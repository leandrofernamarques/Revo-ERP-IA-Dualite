import React, { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Client } from '@/domain/entities/client';
import { ClientsTable } from '@/components/clients/clients-table';
import { ClientForm } from '@/components/clients/client-form';
import { DeleteClientDialog } from '@/components/clients/delete-client-dialog';
import { CreateClientUseCase } from '@/application/use-cases/create-client';
import { UpdateClientUseCase } from '@/application/use-cases/update-client';
import { ListClientsUseCase } from '@/application/use-cases/list-clients';
import { SoftDeleteClientUseCase } from '@/application/use-cases/soft-delete-client';
import { SupabaseClientRepository } from '@/infrastructure/repositories/supabase-client-repository';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/auth-context';
import { DuplicatedEmailError } from '@/domain/errors/client-errors';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';

const clientRepository = new SupabaseClientRepository();
const createClientUseCase = new CreateClientUseCase(clientRepository);
const updateClientUseCase = new UpdateClientUseCase(clientRepository);
const listClientsUseCase = new ListClientsUseCase(clientRepository);
const softDeleteClientUseCase = new SoftDeleteClientUseCase(clientRepository);

export function ClientsPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | undefined>();
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const pageSize = 20;

  const {
    data: clientsData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['clients', page, searchQuery, user?.id],
    queryFn: async () => {
      const result = await listClientsUseCase.execute({
        page,
        pageSize,
        q: searchQuery || undefined,
      });
      if (!result.success) throw result.error;
      return result.data;
    },
    enabled: !!user,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; phone?: string }) => {
      if (!user) throw new Error('Usuário não autenticado');
      const result = await createClientUseCase.execute(data, user.id);
      if (!result.success) throw result.error;
      return result.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast({ title: 'Sucesso', description: 'Cliente criado com sucesso!' });
    },
    onError: (err) => {
      const message = err instanceof DuplicatedEmailError ? err.message : 'Erro ao criar cliente.';
      toast({ title: 'Erro', description: message, variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: { id: string; name: string; email: string; phone?: string }) => {
      const { id, ...updateData } = data;
      const result = await updateClientUseCase.execute(id, updateData);
      if (!result.success) throw result.error;
      return result.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast({ title: 'Sucesso', description: 'Cliente atualizado com sucesso!' });
    },
    onError: (err) => {
      const message = err instanceof DuplicatedEmailError ? err.message : 'Erro ao atualizar cliente.';
      toast({ title: 'Erro', description: message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const result = await softDeleteClientUseCase.execute(id);
      if (!result.success) throw result.error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      toast({ title: 'Sucesso', description: 'Cliente excluído com sucesso!' });
    },
    onError: () => {
      toast({ title: 'Erro', description: 'Erro ao excluir cliente.', variant: 'destructive' });
    },
  });

  const handlePageChange = useCallback((newPage: number) => setPage(newPage), []);
  const handleSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
    setPage(1);
  }, []);
  const handleCreateClick = useCallback(() => {
    setSelectedClient(undefined);
    setShowForm(true);
  }, []);
  const handleEditClick = useCallback((client: Client) => {
    setSelectedClient(client);
    setShowForm(true);
  }, []);
  const handleDeleteClick = useCallback((client: Client) => {
    setSelectedClient(client);
    setShowDeleteDialog(true);
  }, []);

  const handleFormSubmit = async (data: { name: string; email: string; phone?: string }) => {
    if (selectedClient) {
      await updateMutation.mutateAsync({ id: selectedClient.id, ...data });
    } else {
      await createMutation.mutateAsync(data);
    }
  };

  const handleDeleteConfirm = async () => {
    if (selectedClient) {
      await deleteMutation.mutateAsync(selectedClient.id);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (error) {
    return <div className="p-8 text-center text-destructive">Erro ao carregar clientes.</div>;
  }

  return (
    <div className="min-h-screen glass p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Clientes</h1>
            <p className="text-muted-foreground">Gerencie seus clientes de forma simples.</p>
          </div>
          <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Sair">
            <LogOut className="h-5 w-5" />
          </Button>
        </header>

        <main>
          <ClientsTable
            clients={clientsData?.clients || []}
            total={clientsData?.total || 0}
            page={page}
            pageSize={pageSize}
            loading={isLoading}
            searchQuery={searchQuery}
            onPageChange={handlePageChange}
            onSearchChange={handleSearchChange}
            onCreateClick={handleCreateClick}
            onEditClick={handleEditClick}
            onDeleteClick={handleDeleteClick}
          />
        </main>

        <ClientForm
          open={showForm}
          onOpenChange={setShowForm}
          client={selectedClient}
          onSubmit={handleFormSubmit}
          loading={createMutation.isPending || updateMutation.isPending}
        />

        <DeleteClientDialog
          open={showDeleteDialog}
          onOpenChange={setShowDeleteDialog}
          client={selectedClient}
          onConfirm={handleDeleteConfirm}
          loading={deleteMutation.isPending}
        />
      </div>
    </div>
  );
}
