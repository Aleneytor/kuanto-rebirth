export const INITIAL_RATES = { bcv: 0, euro: 0, parallel: 0, lastUpdate: '', nextRates: null };

// Claves de AsyncStorage: se mantienen los mismos nombres que usaba la web
// (localStorage) para que sea fácil migrar/razonar sobre los datos.
export const STORAGE_KEYS = {
  rateOrder: '@app_rate_order',
  ratesCache: '@app_rates_cache',
  lastUpdate: '@app_last_update_timestamp',
  historyCache: (range) => `@app_history_cache_${range}`,
  usdtHistoryCache: (range) => `@app_usdt_history_cache_${range}`,
  paymentMethods: '@payment_methods',
  introShown: '@app_intro_shown',
  firstRunDone: '@app_first_run_done',
  notifications: '@app_notifications',
  // De la app Android nativa (SharedPreferences "kuanto_prefs")
  openCount: 'open_count',
  reviewShown: 'review_shown',
  lastDailyNotifyDay: 'last_daily_notify_day',
  lastBcvDate: 'last_bcv_date',
};
