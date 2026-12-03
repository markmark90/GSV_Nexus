import {
  ApartmentRounded,
  AssignmentOutlined,
  BusinessOutlined,
  ChevronRightRounded,
  ConstructionOutlined,
  DescriptionOutlined,
  PeopleAltOutlined,
  ReceiptLongOutlined,
  TrendingUpRounded,
  TuneRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  IconButton,
  LinearProgress,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material'
import '../styles/dashboard.css'

const modules = [
  { title: 'DMS', text: '124 nova dokumenta', icon: <DescriptionOutlined />, tone: 'blue' },
  { title: 'Financije', text: '38 računa na čekanju', icon: <ReceiptLongOutlined />, tone: 'orange' },
  { title: 'Gradilišta', text: '12 aktivnih projekata', icon: <ConstructionOutlined />, tone: 'green' },
  { title: 'Partneri', text: '286 evidentiranih partnera', icon: <ApartmentRounded />, tone: 'violet' },
]

const activities = [
  { title: 'Nova verzija dokumenta', detail: 'UGOVOR-PARTNER-2026.pdf', time: 'Prije 12 min', icon: <DescriptionOutlined /> },
  { title: 'Odobren za isplatu', detail: 'Račun #2026-1048', time: 'Prije 48 min', icon: <ReceiptLongOutlined /> },
  { title: 'Novi zadatak dodijeljen', detail: 'Situacija — Objekt A', time: 'Prije 2 sata', icon: <AssignmentOutlined /> },
]

type DashboardPageProps = {
  onBackToApps: () => void
}

export default function DashboardPage({ onBackToApps }: DashboardPageProps) {
  return (
    <>
      <Box className="page-heading">
        <Box>
          <Typography className="eyebrow">PONEDJELJAK, 24. SRPNJA 2026.</Typography>
          <Typography component="h1">Dobro jutro, Marko</Typography>
        </Box>
        <Button
          className="primary-action"
          startIcon={<DescriptionOutlined />}
          onClick={onBackToApps}
        >
          Sve aplikacije
        </Button>
      </Box>
      <Box className="module-grid">
        {modules.map((module) => (
          <Card key={module.title} className="module-card" elevation={0}>
            <Box className={`module-icon ${module.tone}`}>{module.icon}</Box>
            <Box>
              <Typography className="module-title">{module.title}</Typography>
              <Typography className="module-text">{module.text}</Typography>
            </Box>
            <IconButton className="card-arrow" aria-label={`Otvori ${module.title}`}>
              <ChevronRightRounded />
            </IconButton>
          </Card>
        ))}
      </Box>

      <Box className="dashboard-grid">
        <Card className="finance-card" elevation={0}>
          <Box className="card-header">
            <Box>
              <Typography className="card-title">Financijski pregled</Typography>
              <Typography className="card-subtitle">Posljednjih 6 mjeseci</Typography>
            </Box>
            <Button className="period-button">Ovaj mjesec <ChevronRightRounded /></Button>
          </Box>
          <Box className="chart-summary">
            <Box>
              <Typography className="summary-label">Ukupni prihodi</Typography>
              <Typography className="summary-value">1.284.620,00 €</Typography>
            </Box>
            <Box className="trend-chip"><TrendingUpRounded /> 12,8%</Box>
          </Box>
          <Box className="chart" aria-label="Graf prihoda i rashoda">
            <svg viewBox="0 0 680 220" role="img">
              <g className="grid-lines">
                <line x1="35" y1="25" x2="660" y2="25" />
                <line x1="35" y1="75" x2="660" y2="75" />
                <line x1="35" y1="125" x2="660" y2="125" />
                <line x1="35" y1="175" x2="660" y2="175" />
              </g>
              <path className="income-area" d="M35 170 C90 155 120 142 165 148 C220 155 245 105 290 112 C340 120 365 82 410 92 C460 103 490 55 535 67 C580 78 610 42 660 35 L660 175 L35 175 Z" />
              <path className="income-line" d="M35 170 C90 155 120 142 165 148 C220 155 245 105 290 112 C340 120 365 82 410 92 C460 103 490 55 535 67 C580 78 610 42 660 35" />
              <path className="expense-line" d="M35 158 C90 165 120 155 165 160 C220 166 245 140 290 145 C340 150 365 132 410 138 C460 144 490 115 535 122 C580 128 610 108 660 112" />
              <g className="chart-dots">
                <circle cx="35" cy="170" r="4" />
                <circle cx="165" cy="148" r="4" />
                <circle cx="290" cy="112" r="4" />
                <circle cx="410" cy="92" r="4" />
                <circle cx="535" cy="67" r="4" />
                <circle cx="660" cy="35" r="5" />
              </g>
            </svg>
            <Box className="chart-labels">
              <span>Veljača</span><span>Ožujak</span><span>Travanj</span>
              <span>Svibanj</span><span>Lipanj</span><span>Srpanj</span>
            </Box>
          </Box>
          <Stack direction="row" spacing={3} className="chart-legend">
            <Box><span className="legend-dot income" />Prihodi</Box>
            <Box><span className="legend-dot expense" />Rashodi</Box>
          </Stack>
        </Card>

        <Card className="activity-card" elevation={0}>
          <Box className="card-header">
            <Box>
              <Typography className="card-title">Najnovije aktivnosti</Typography>
              <Typography className="card-subtitle">Vaš poslovni sustav</Typography>
            </Box>
            <IconButton className="card-menu"><TuneRounded /></IconButton>
          </Box>
          <List className="activity-list" disablePadding>
            {activities.map((activity) => (
              <ListItemButton key={activity.title} className="activity-item">
                <ListItemIcon className="activity-icon">{activity.icon}</ListItemIcon>
                <ListItemText
                  primary={activity.title}
                  secondary={
                    <Box component="span" className="activity-detail">
                      <span>{activity.detail}</span>
                      <span>{activity.time}</span>
                    </Box>
                  }
                />
              </ListItemButton>
            ))}
          </List>
          <Button className="view-all">Pogledaj sve aktivnosti <ChevronRightRounded /></Button>
        </Card>
      </Box>

      <Box className="bottom-grid">
        <Card className="task-card" elevation={0}>
          <Box className="card-header">
            <Box>
              <Typography className="card-title">Zadaci na čekanju</Typography>
              <Typography className="card-subtitle">Potrebna vaša odluka</Typography>
            </Box>
            <Typography className="task-count">5</Typography>
          </Box>
          <Box className="task-progress">
            <Box>
              <Typography>Dovršenost ovog tjedna</Typography>
              <Typography>68%</Typography>
            </Box>
            <LinearProgress variant="determinate" value={68} />
          </Box>
        </Card>
        <Card className="quick-card" elevation={0}>
          <Typography className="card-title">Brze poveznice</Typography>
          <Box className="quick-links">
            <Button startIcon={<PeopleAltOutlined />}>Novi partner</Button>
            <Button startIcon={<ReceiptLongOutlined />}>Novi račun</Button>
            <Button startIcon={<BusinessOutlined />}>Novo gradilište</Button>
            <Button startIcon={<TrendingUpRounded />}>Novi izvještaj</Button>
          </Box>
        </Card>
      </Box>
    </>
  )
}
