import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchRealEstateHoldings, patchMonthlyRent } from '../api/realEstate';

export function useRealEstate() {
  return useQuery({
    queryKey: ['real-estate'],
    queryFn: fetchRealEstateHoldings,
  });
}

export function useUpdateRent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, monthlyRent }: { id: string; monthlyRent: number }) =>
      patchMonthlyRent(id, monthlyRent),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['real-estate'] });
    },
  });
}
