import { Box, UnstyledButton } from '@mantine/core';
import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  GraduationCap,
  LayoutDashboard,
  type LucideIcon,
} from 'lucide-react';

export type TabId = 'overview' | 'plan' | 'agenda' | 'courses' | 'guide';

const TABS: { id: TabId; label: string; short: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Visão Geral', short: 'Visão', icon: LayoutDashboard },
  { id: 'plan', label: 'Plano de Estudos', short: 'Plano', icon: CalendarRange },
  { id: 'agenda', label: 'Agenda Semanal', short: 'Agenda', icon: CalendarDays },
  { id: 'courses', label: 'Cadeiras', short: 'Cadeiras', icon: BookOpen },
  { id: 'guide', label: 'Guia de Professores', short: 'Guia', icon: GraduationCap },
];

interface TabsProps {
  active: TabId;
  onChange: (tab: TabId) => void;
}

export function Tabs({ active, onChange }: TabsProps) {
  return (
    <>
      <Box
        component="nav"
        className="tabs"
        aria-label="Seções"
      >
        <Box className="tabs-inner">
          {TABS.map((tab) => (
            <UnstyledButton
              key={tab.id}
              type="button"
              className={`tab ${active === tab.id ? 'active' : ''}`}
              aria-current={active === tab.id ? 'page' : undefined}
              onClick={() => onChange(tab.id)}
            >
              {tab.label}
            </UnstyledButton>
          ))}
        </Box>
      </Box>

      <Box component="nav" className="mobile-nav" aria-label="Navegação principal">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <UnstyledButton
              key={tab.id}
              type="button"
              className={`mobile-nav-item ${isActive ? 'active' : ''}`}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onChange(tab.id)}
            >
              <Icon size={20} aria-hidden="true" />
              <span className="mobile-nav-label">{tab.short}</span>
            </UnstyledButton>
          );
        })}
      </Box>
    </>
  );
}
