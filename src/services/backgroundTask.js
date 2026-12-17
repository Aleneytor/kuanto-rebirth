import { Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

// Retirar el sondeo anterior al actualizar. El BCV ya llega por push.
const legacyTask = 'kuanto-rate-check';

export async function unregisterBackgroundFetch() {
  if (Platform.OS === 'web' || isRunningInExpoGo()) return;
  if (await TaskManager.isTaskRegisteredAsync(legacyTask)) {
    await BackgroundTask.unregisterTaskAsync(legacyTask);
  }
}
