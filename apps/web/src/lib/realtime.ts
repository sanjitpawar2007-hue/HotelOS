import { useEffect } from 'react';
import { supabaseClient } from './supabaseClient';

/**
 * Subscribes to Supabase Realtime postgres_changes for an authenticated staff
 * restaurant scope and triggers snapshot resync on reconnection or tab focus.
 */
export function useRestaurantRealtime(
  restaurantId: string | null | undefined,
  onSyncNeeded: () => void,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled || !supabaseClient || !restaurantId) return;

    const filter = `restaurant_id=eq.${restaurantId}`;
    const tables = ['orders', 'order_courses', 'order_items', 'service_requests', 'tables', 'bills', 'payments'];
    let channel = supabaseClient.channel(`restaurant-ops:${restaurantId}`);

    for (const table of tables) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter },
        () => {
          onSyncNeeded();
        },
      );
    }

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        onSyncNeeded();
      }
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        onSyncNeeded();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void supabaseClient?.removeChannel(channel);
    };
  }, [enabled, onSyncNeeded, restaurantId]);
}

/**
 * Subscribes a guest smartphone strictly to its unguessable table-session
 * broadcast topic (never exposing other tables' rows).
 */
export function useGuestSessionRealtime(
  channelTopic: string | null | undefined,
  onEvent: () => void,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled || !supabaseClient || !channelTopic) return;

    const channel = supabaseClient
      .channel(channelTopic)
      .on('broadcast', { event: '*' }, () => {
        onEvent();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          onEvent();
        }
      });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        onEvent();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void supabaseClient?.removeChannel(channel);
    };
  }, [channelTopic, enabled, onEvent]);
}
