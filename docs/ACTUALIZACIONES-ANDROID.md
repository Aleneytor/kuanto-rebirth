# Avisos de actualización y errores de Android

## Antes de publicar Kuanto 3.0

1. [La migración](../supabase/migrations/20261218000100_kuanto_android_updates.sql) ya se ejecutó directamente por SQL en [kuanto-mobile](https://supabase.com/dashboard/project/ghyznbisjcdmtuaelhmg/editor) el 18 de diciembre de 2026. No volver a ejecutarla en ese proyecto. La consulta de la app devolvió `200 []`. Se verificó que la seguridad por fila limita la lectura a las filas activas y que los roles `anon` y `authenticated` carecen de permisos de escritura.
2. La 3.0.0 de desarrollo (código 18) abrió en el Honor con tasas y sin aviso. Repetir la comprobación en la distribución interna. El modal podrá aparecer cuando haya una actualización posterior a la 3.0. La 2.1.0 carece de este código.
3. Verificar el primer informe en [Firebase Crashlytics](https://console.firebase.google.com/project/kuanto-d73e7/crashlytics) con la distribución interna. Revisar las declaraciones de datos de Google Play y la política de privacidad para incluir los datos de diagnóstico que utiliza la aplicación.

## Al publicar una versión posterior

Crear una fila en el editor de tablas de Supabase en `public.kuanto_android_updates`. El siguiente ejemplo es un borrador ficticio. Sustituir los números y las novedades por los de la versión que corresponda.

```sql
insert into public.kuanto_android_updates
  (version_code, version_name, notes, mandatory, enabled)
values
  (19, '3.0.1', array['Mejoramos el rendimiento y corregimos algunos errores. Actualiza para tener la última versión de Kuanto.'], false, false);
```

- `version_code` es el número entero de Play. El texto `version_name` se muestra en pantalla. Usar tres componentes numéricos. El título "¡Una nueva versión está disponible!" está fijo en la app y debajo se muestra `notes`: se prefiere una sola frase general, como la del ejemplo. Admite de uno a ocho textos de hasta 240 caracteres, cada uno en su propio párrafo.
- Activar `enabled` cuando la versión esté disponible en Play para los destinatarios. La app solo consulta el código activo más alto. El enlace a Kuanto en Play está fijo en la app.
- Si `mandatory` es falso, la X o Atrás cierran el aviso para ese código durante 72 horas. Una versión posterior se evalúa por separado. Si es verdadero, el aviso no se puede cerrar y se ignora un descarte anterior. Usar esta opción solo después del despliegue completo y de comprobar la disponibilidad en los dispositivos compatibles.
- Para retirar un aviso, desactivar `enabled`. Si quedan versiones anteriores activas, se vuelve a evaluar la de mayor código. La app consulta al iniciar tras la bienvenida y periódicamente en primer plano. Si Supabase falla, Kuanto sigue disponible y vuelve a intentarlo.
- Para hacer pruebas sin anunciar una versión falsa a usuarios reales, usar datos simulados o una base de pruebas. No activar el borrador en producción.

## Monitoreo

Kuanto usa Firebase Crashlytics en Android con el mismo proyecto que las notificaciones. Expo aplica Google Services mediante `android.googleServicesFile` y el plugin de Crashlytics se declara en `app.json`. No se añade Firebase a iOS ni a web.

La compilación de desarrollo deja desactivado el envío. En producción se registran fallos nativos, excepciones JS y errores recuperables de pantalla, tasas, notificaciones, exportación y actualización. Los informes manuales usan una etiqueta de operación y la pila, sin adjuntar el mensaje original, el formulario ni identificadores de usuario. Se limita cada categoría a un informe por minuto.

Para validar el envío, usar una compilación interna con recopilación habilitada y un error de prueba controlado. Reiniciar la aplicación y verificar el evento y la versión en Firebase. No provocar cierres en producción. Conservar los mapas de código fuente de cada AAB para investigar trazas JS minificadas.

Referencias de [Crashlytics para React Native](https://rnfirebase.io/crashlytics/usage) y [datos de diagnóstico de Firebase en Android](https://firebase.google.com/docs/android/play-data-disclosure).
