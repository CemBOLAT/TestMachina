import { Box, Container, Typography } from '@mui/material';

export default function Home() {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        px: 2,
        color: 'common.white',
        background:
          'radial-gradient(1200px circle at -10% -10%, rgba(255,255,255,0.10), rgba(255,255,255,0) 40%), ' +
          'radial-gradient(800px circle at 110% 110%, rgba(255,255,255,0.12), rgba(255,255,255,0) 30%), ' +
          'linear-gradient(135deg, #1e3a8a 0%, #7c3aed 50%, #ef4444 100%)',
      }}
    >
      <Container maxWidth="md">
        <Typography variant="h2" sx={{ fontWeight: 800, letterSpacing: 1, textShadow: '0 6px 24px rgba(0,0,0,0.35)' }}>
          TestMachina
        </Typography>
        <Typography variant="h6" sx={{ mt: 2, opacity: 0.95, textShadow: '0 2px 12px rgba(0,0,0,0.35)' }}>
          Yöneticinizden test kodu alın
        </Typography>
      </Container>
    </Box>
  );
}