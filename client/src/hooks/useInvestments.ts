import { useQuery } from '@tanstack/react-query';
import { fetchInvestments } from '../api/investments';

export function useInvestments() {
  return useQuery({
    queryKey: ['investments'],
    queryFn: fetchInvestments,
  });
}
