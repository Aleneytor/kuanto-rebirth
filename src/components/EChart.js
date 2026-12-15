/**
 * Envoltorio de Apache ECharts para React Native
 * (@wuba/react-native-echarts con renderizador SVG).
 *
 * - SVG usa react-native-svg → funciona en Expo Go (Skia requeriría otro
 *   módulo nativo).
 * - Gestos con react-native-gesture-handler: el arrastre horizontal recorre
 *   el gráfico y el vertical deja hacer scroll a la pantalla.
 *
 * Props:
 *   option        Opción de ECharts (se aplica completa en cada cambio), o
 *                 una función (ancho) → opción si depende del ancho medido.
 *   height        Alto en px. El ancho se mide con onLayout.
 *   onPointIndex  (index | -1) → punto señalado al tocar/arrastrar.
 *   restIndex     Punto que queda señalado cuando nadie toca el gráfico
 *                 (p. ej. el último). Sin él, el indicador se oculta.
 *   restDelay     ms antes de señalar el punto de reposo tras cada cambio
 *                 (para que aparezca cuando termina de dibujarse la línea).
 */
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import SvgChart, { SVGRenderer } from '@wuba/react-native-echarts/svgChart';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';

echarts.use([SVGRenderer, LineChart, GridComponent, TooltipComponent]);

export { echarts };

// Arrastre horizontal = recorrer el gráfico. Vertical = scroll de la pantalla.
// Sin pinch (no hace falta zoom).
function chartGestures([pan, , tap]) {
  pan.activeOffsetX([-6, 6]).failOffsetY([-10, 10]);
  return [pan, tap];
}

const HIDE_TIP_DELAY_MS = 1500;

export default function EChart({ option, height, onPointIndex, restIndex, restDelay = 50 }) {
  const svgRef = useRef(null);
  const chartRef = useRef(null);
  const callbackRef = useRef(onPointIndex);
  const restRef = useRef(restIndex);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    callbackRef.current = onPointIndex;
  }, [onPointIndex]);
  useEffect(() => {
    restRef.current = restIndex;
  }, [restIndex]);

  // Crear / destruir la instancia cuando hay ancho medido.
  useEffect(() => {
    if (!svgRef.current || width === 0) return undefined;
    const chart = echarts.init(svgRef.current, null, { renderer: 'svg', width, height });
    chartRef.current = chart;
    let hideTimer = null;

    chart.on('updateAxisPointer', (event) => {
      const info = event.axesInfo && event.axesInfo.find((a) => a.axisDim === 'x');
      callbackRef.current?.(info ? Math.round(Number(info.value)) : -1);
    });

    // Al soltar el dedo, ocultar el indicador después de un momento.
    const zr = chart.getZr();
    const scheduleHide = () => {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        // Con punto de reposo se vuelve a él; si no, se oculta el indicador.
        if (restRef.current >= 0) {
          chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: restRef.current });
        } else {
          chart.dispatchAction({ type: 'hideTip' });
        }
        callbackRef.current?.(-1);
      }, HIDE_TIP_DELAY_MS);
    };
    zr.on('mouseup', scheduleHide);
    zr.on('mousedown', () => clearTimeout(hideTimer));

    return () => {
      clearTimeout(hideTimer);
      chart.dispose();
      chartRef.current = null;
    };
  }, [width, height]);

  // Aplicar la opción (notMerge: reemplaza todo, así cambian datos y colores).
  useEffect(() => {
    const chart = chartRef.current;
    const resolved = typeof option === 'function' ? option(width) : option;
    if (!chart || !resolved) return undefined;
    chart.setOption(resolved, true);
    // Deja el indicador fijo en el punto de reposo tras la animación de entrada.
    if (restIndex === undefined || restIndex < 0) return undefined;
    const t = setTimeout(() => {
      if (chartRef.current === chart) chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: restIndex });
    }, restDelay);
    return () => clearTimeout(t);
  }, [option, width, height, restIndex, restDelay]);

  return (
    <View
      style={{ width: '100%', height }}
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && w !== width) setWidth(w);
      }}
    >
      <SvgChart ref={svgRef} useRNGH gesture={chartGestures} />
    </View>
  );
}
