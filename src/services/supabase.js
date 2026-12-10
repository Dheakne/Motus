import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Sem `storage`, fora do navegador o Supabase guarda a sessão só na memória
// e ela se perde ao fechar o app. Com o AsyncStorage, o login sobrevive ao
// reabrir e o token é renovado automaticamente. Na web, o AsyncStorage usa
// o localStorage, então o comportamento lá não muda. `detectSessionInUrl`
// fica no padrão: a recuperação de senha na web lê o token pela URL.
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
  },
});
