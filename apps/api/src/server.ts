import { apiEnv, isSupabaseConfigured } from './config/env.js';
import { createApp } from './app.js';
import { MemoryStore } from './services/memoryStore.js';
import { SupabaseStore } from './services/supabaseStore.js';

if (apiEnv.NODE_ENV === 'production' && !isSupabaseConfigured) {
  throw new Error(
    'Refusing to start in production without SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY',
  );
}

const store = isSupabaseConfigured ? new SupabaseStore() : new MemoryStore();
const app = createApp(store);

app.listen(apiEnv.PORT, () => {
  console.log(
    `[SmartServe API] Listening on http://localhost:${apiEnv.PORT} (mode=${store.mode})`,
  );
});
