// Esconde avisos de desenvolvimento conhecidos e inofensivos.
// Este arquivo DEVE ser importado antes de qualquer módulo que carregue
// expo-notifications (o aviso é disparado no momento do import).
import { LogBox } from "react-native";

// O expo-notifications avisa, ao carregar, que o push REMOTO não existe mais no
// Expo Go (Android, SDK 53+). O Motus usa só notificações LOCAIS, que funcionam
// no Expo Go e no APK; no APK esse aviso nem aparece.
LogBox.ignoreLogs([
  "expo-notifications: Android Push notifications (remote notifications)",
]);
