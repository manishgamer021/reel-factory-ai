import { AppProvider, useApp } from './store/AppContext';
import { Layout } from './components/Layout';
import { Toast } from './components/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { AccountsPage } from './pages/AccountsPage';
import { ResearchPage } from './pages/ResearchPage';
import { IdeaGeneratorPage } from './pages/IdeaGeneratorPage';
import { ScriptStudioPage } from './pages/ScriptStudioPage';
import { VoiceoverStudioPage } from './pages/VoiceoverStudioPage';
import { VideoProductionPage } from './pages/VideoProductionPage';
import { CalendarPage } from './pages/CalendarPage';
import { ApprovalCenterPage } from './pages/ApprovalCenterPage';
import { PublishingQueuePage } from './pages/PublishingQueuePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

function Router() {
  const { page } = useApp();
  switch (page) {
    case 'accounts':
      return <AccountsPage />;
    case 'research':
      return <ResearchPage />;
    case 'ideas':
      return <IdeaGeneratorPage />;
    case 'scripts':
      return <ScriptStudioPage />;
    case 'voiceover':
      return <VoiceoverStudioPage />;
    case 'video':
      return <VideoProductionPage />;
    case 'calendar':
      return <CalendarPage />;
    case 'approval':
      return <ApprovalCenterPage />;
    case 'queue':
      return <PublishingQueuePage />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <Layout>
        <Router />
      </Layout>
      <Toast />
    </AppProvider>
  );
}
