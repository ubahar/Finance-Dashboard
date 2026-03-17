import { useQuery } from '@tanstack/react-query';
import { fetchStockOptions } from '../api/stockOptions';

export function useStockOptions() {
  return useQuery({
    queryKey: ['stock-options'],
    queryFn: fetchStockOptions,
  });
}
