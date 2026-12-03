import { useState } from 'react'
import {
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  InputBase,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material'
import {
  ArrowBackRounded,
  ChevronRightRounded,
  LogoutRounded,
  NotificationsNoneRounded,
  PeopleAltOutlined,
  PersonRounded,
  SearchRounded,
  SettingsOutlined,
  TuneRounded,
} from '@mui/icons-material'
import graditeljLogo from '../assets/graditelj_logo_novo.png'
import type { AppView, LocalUser } from '../types/auth'

type AppHeaderProps = {
  activeView: AppView
  currentUser: LocalUser
  onBackToApps: () => void
  onLogout: () => void
  onManageUsers: () => void
}

export default function AppHeader({
  activeView,
  currentUser,
  onBackToApps,
  onLogout,
  onManageUsers,
}: AppHeaderProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)

  return (
    <AppBar className="topbar" elevation={0} position="sticky">
      <Toolbar className="toolbar">
        {activeView === 'apps' && (
          <Box className="launcher-brand">
            <Box className="brand-mark"><img src={graditeljLogo} alt="GSV" /></Box>
            <Box>
              <Typography className="brand-name">GSV GRADIX</Typography>
              <Typography className="brand-subtitle">POSLOVNI SUSTAV</Typography>
            </Box>
          </Box>
        )}
        {activeView !== 'apps' && (
          <IconButton
            aria-label="Natrag na aplikacije"
            className="back-to-apps"
            onClick={onBackToApps}
          >
            <ArrowBackRounded />
            <Typography>Natrag na aplikacije</Typography>
          </IconButton>
        )}
        <Box className="search-box">
          <SearchRounded className="search-icon" />
          <InputBase
            fullWidth
            placeholder="Pretraži dokumente, partnere, račune..."
            inputProps={{ 'aria-label': 'Globalno pretraživanje' }}
          />
          <Box className="search-shortcut">Ctrl K</Box>
        </Box>

        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <IconButton aria-label="Filtri" className="top-icon">
            <TuneRounded />
          </IconButton>
          <IconButton aria-label="Obavijesti" className="top-icon">
            <Badge variant="dot" color="error">
              <NotificationsNoneRounded />
            </Badge>
          </IconButton>
          <Divider orientation="vertical" flexItem className="top-divider" />
          <Button
            className="profile-button"
            onClick={(event) => setAnchorEl(event.currentTarget)}
            endIcon={<ChevronRightRounded />}
          >
            <Avatar className="profile-avatar">
              {currentUser.displayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
            </Avatar>
            <Box className="profile-copy">
              <Typography>{currentUser.displayName}</Typography>
              <Typography>
                {currentUser.isAdministrator
                  ? 'Administrator'
                  : currentUser.hasUraPermission
                    ? 'URA ovlaštenje'
                    : 'Pregled korisnik'}
              </Typography>
            </Box>
          </Button>
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            className="profile-menu"
          >
            <MenuItem onClick={() => setAnchorEl(null)}>
              <PersonRounded fontSize="small" /> Moj profil
            </MenuItem>
            <MenuItem onClick={() => setAnchorEl(null)}>
              <SettingsOutlined fontSize="small" /> Postavke
            </MenuItem>
            {currentUser.isAdministrator && (
              <MenuItem
                onClick={() => {
                  setAnchorEl(null)
                  onManageUsers()
                }}
              >
                <PeopleAltOutlined fontSize="small" /> Korisnici
              </MenuItem>
            )}
            <Divider />
            <MenuItem onClick={onLogout}>
              <LogoutRounded fontSize="small" /> Odjava
            </MenuItem>
          </Menu>
        </Stack>
      </Toolbar>
    </AppBar>
  )
}
