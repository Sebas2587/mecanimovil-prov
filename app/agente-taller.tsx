import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { AgenteTallerScreen } from '@/components/agente-taller/AgenteTallerScreen';

export default function AgenteTallerRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  return <AgenteTallerScreen />;
}
