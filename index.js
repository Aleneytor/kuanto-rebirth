// La tarea en segundo plano (notificaciones de tasas) debe definirse en el
// scope global ANTES de que arranque la app, para que el sistema pueda
// ejecutarla aunque la app esté cerrada.
import './src/services/backgroundTask';

// expo-router siempre debe ir al final.
import 'expo-router/entry';
