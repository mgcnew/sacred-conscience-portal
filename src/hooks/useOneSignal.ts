import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  initOneSignal,
  requestNotificationPermission,
  isPushEnabled,
  setExternalUserId,
  removeExternalUserId,
  setUserTags,
} from '@/lib/onesignal';

export function useOneSignal() {
  const { user } = useAuth();
  const [isInitialized, setIsInitialized] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);

  // Inicializar OneSignal
  useEffect(() => {
    const init = async () => {
      const success = await initOneSignal();
      setIsInitialized(success);
      
      if (success) {
        const enabled = await isPushEnabled();
        setPermissionGranted(enabled);
      }
    };
    
    init();
  }, []);

  // Vincular usuário ao OneSignal quando logar. A permissão NÃO é pedida
  // aqui: o pedido automático 2s após cada login somava um terceiro aviso
  // de notificação ao primeiro acesso. Agora ele vem num só lugar, depois
  // da primeira inscrição (PedidoNotificacao, na tela de inscrição feita).
  useEffect(() => {
    if (!isInitialized) return;

    const syncUser = async () => {
      if (user?.id) {
        await setExternalUserId(user.id);
        // Adicionar tags úteis para segmentação
        await setUserTags({
          user_id: user.id,
          email: user.email || '',
        });
        setPermissionGranted(await isPushEnabled());
      } else {
        await removeExternalUserId();
      }
    };

    syncUser();
  }, [user?.id, user?.email, isInitialized]);

  // Solicitar permissão de notificação
  const requestPermission = useCallback(async () => {
    const granted = await requestNotificationPermission();
    setPermissionGranted(granted);
    return granted;
  }, []);

  return {
    isInitialized,
    permissionGranted,
    requestPermission,
  };
}

export default useOneSignal;
