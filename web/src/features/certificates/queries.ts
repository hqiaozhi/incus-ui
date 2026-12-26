import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  addCertificate,
  deleteCertificate,
  fetchCertificates,
  type AddCertificateInput,
} from './api';

export function useCertificates() {
  return useQuery({
    queryKey: queryKeys.certificates.list,
    queryFn: fetchCertificates,
  });
}

export function useAddCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddCertificateInput) => addCertificate(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'certificates'] }),
  });
}

export function useDeleteCertificate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fingerprint: string) => deleteCertificate(fingerprint),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'certificates'] }),
  });
}
