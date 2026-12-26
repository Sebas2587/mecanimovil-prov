import { Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '@/context/AuthContext';
import { AgentePanel } from '@/components/agente-taller/AgentePanel';
import { navigateBack } from '@/utils/navigateBack';

/** Solo para el enlace directo; dentro de la app el agente se abre como panel. */
export default function AgenteTallerRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  return (
    <>
      <StatusBar style="light" />
      <AgentePanel fondoSolido onCerrar={() => navigateBack('/(tabs)')} />
    </>
  );
}
