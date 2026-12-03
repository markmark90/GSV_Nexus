import {
  AssignmentOutlined,
  BadgeOutlined,
  ConstructionOutlined,
  DashboardOutlined,
  FolderOutlined,
  Inventory2Outlined,
  PeopleAltOutlined,
  SettingsOutlined,
} from '@mui/icons-material'
import { Box, Card, CardActionArea, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import '../styles/applications.css'
import type { LocalUser } from '../types/auth'

type ApplicationsPageProps = {
  currentUser: LocalUser
  onOpenDashboard: () => void
  onOpenDms: (section?: string) => void
  onOpenUsers: () => void
  onOpenPartners: () => void
}

type HomeModule = {
  title: string
  description: string
  icon: ReactNode
  tone: string
  permissionKey: string
  onClick?: () => void
}

export default function ApplicationsPage({
  currentUser,
  onOpenDashboard,
  onOpenDms,
  onOpenUsers,
  onOpenPartners,
}: ApplicationsPageProps) {
  const canAccess = (permissionKey: string) =>
    currentUser.isAdministrator || currentUser.applicationPermissions.includes(permissionKey)
  const canOpenDashboard = canAccess('dashboard')
  const canOpenReports = canAccess('reports')
  const canOpenIntegrations = canAccess('integrations')
  const canOpenAiAgent = canAccess('ai-agent')

  const modules: HomeModule[] = [
    {
      title: 'Radni nalozi',
      description: 'Jezgra radnih zadataka i operativnog praćenja.',
      icon: <AssignmentOutlined />,
      tone: 'blue',
      permissionKey: 'workflow',
    },
    {
      title: 'Kadrovski',
      description: 'Radnici i evidencija radnih sati.',
      icon: <BadgeOutlined />,
      tone: 'violet',
      permissionKey: 'human-resources',
    },
    {
      title: 'Materijali',
      description: 'Popis materijala, zalihe i utrošak.',
      icon: <Inventory2Outlined />,
      tone: 'orange',
      permissionKey: 'materials',
    },
    {
      title: 'Gradilišta',
      description: 'Teren, projekti i građevinske situacije.',
      icon: <ConstructionOutlined />,
      tone: 'green',
      permissionKey: 'construction-sites',
    },
    {
      title: 'DMS',
      description: 'Ulazna pošta, ovjere, računi, e-računi, ugovori i arhiva.',
      icon: <FolderOutlined />,
      tone: 'blue',
      permissionKey: 'dms',
      onClick: () => onOpenDms(),
    },
    {
      title: 'Partneri',
      description: 'Kontakti, dobavljači i poslovni partneri.',
      icon: <PeopleAltOutlined />,
      tone: 'violet',
      permissionKey: 'partners',
      onClick: onOpenPartners,
    },
    {
      title: 'Izvještaji / Nadzorna ploča',
      description: 'Pregled poslovanja, pokazatelji i izvještaji.',
      icon: <DashboardOutlined />,
      tone: 'orange',
      permissionKey: 'reports',
      ...(canOpenDashboard ? { onClick: onOpenDashboard } : {}),
    },
    {
      title: 'Administracija',
      description: 'Korisnici, integracije i AI Agent.',
      icon: <SettingsOutlined />,
      tone: 'slate',
      permissionKey: 'administration',
      ...(currentUser.isAdministrator ? { onClick: onOpenUsers } : {}),
    },
  ].filter((module) => {
    if (module.permissionKey === 'administration') {
      return currentUser.isAdministrator || canOpenIntegrations || canOpenAiAgent
    }
    if (module.permissionKey === 'reports') return canOpenDashboard || canOpenReports
    return canAccess(module.permissionKey)
  })

  return (
    <>
      <Box className="page-heading home-page-heading">
        <Box>
          <Typography className="eyebrow">GSV GRADIX · POČETNA</Typography>
          <Typography component="h1">
            Dobro došli, {currentUser.displayName.split(' ')[0]}
          </Typography>
          <Typography className="home-page-subtitle">
            Vaš pregled ključnih poslovnih područja i alata.
          </Typography>
        </Box>
      </Box>

      <Box className="home-workspace">
        <Box className="home-module-grid">
          {modules.map((module) => {
            const content = (
              <>
                <Box className="home-module-icon">{module.icon}</Box>
                <Box className="home-module-copy">
                  <Typography component="h2">{module.title}</Typography>
                  <Typography>{module.description}</Typography>
                </Box>
              </>
            )

            return (
              <Card
                key={module.title}
                className={`home-module-card tone-${module.tone}${module.onClick ? ' clickable' : ''}`}
                elevation={0}
                component="article"
              >
                {module.onClick ? (
                  <CardActionArea
                    className="home-module-card-action"
                    onClick={module.onClick}
                  >
                    {content}
                  </CardActionArea>
                ) : (
                  <Box className="home-module-card-content">{content}</Box>
                )}
              </Card>
            )
          })}
        </Box>

        {modules.length === 0 && (
          <Card className="home-empty-card" elevation={0}>
            <Typography>
              Trenutno nemate dodijeljen pristup nijednom modulu. Obratite se administratoru.
            </Typography>
          </Card>
        )}
      </Box>
    </>
  )
}
