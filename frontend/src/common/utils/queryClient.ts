import { QueryClient } from '@tanstack/react-query';

/**
 * Shared TanStack QueryClient configured with:
 * - `staleTime: Infinity`: Once fetched successfully, data is never automatically refetched
 *   unless explicitly invalidated.
 * - `gcTime: 60 minutes`: Garbage-collects cached queries after 1 hour of unmount.
 * - `retry: 2`: If a request fails, retry at most twice more while failing (3 total attempts).
 * - `refetchOnWindowFocus: false`: Prevents duplicate network requests when switching tabs.
 * - `refetchOnMount: false`: Prevents duplicate network requests when components remount.
 * - `refetchOnReconnect: false`: Prevents storming backend when network fluctuates.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      gcTime: 1000 * 60 * 60,
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      refetchOnReconnect: false,
    },
  },
});
