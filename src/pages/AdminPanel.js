import { useEffect, useState } from 'react';
import { Box, Container, Paper, Typography, Button, Stack } from '@mui/material';
import { auth } from '../firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { useNavigate, Link as RouterLink } from 'react-router-dom';

export default function AdminPanel() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setEmail(u?.email || ''));
    return () => unsub();
  }, []);

  const handleSignOut = async () => {
    await signOut(auth);
    navigate('/admin-login', { replace: true });
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', px: 2, bgcolor: '#0b1020' }}>
      <Container maxWidth="sm">
        <Paper elevation={12} sx={{ p: 4, borderRadius: 3 }}>
          <Stack spacing={4} alignItems="center">
            {/* Orta üst: karşılama */}
            <Typography variant="h6" sx={{ fontWeight: 700, textAlign: 'center' }}>
              Hoş geldin, {email || 'yönetici'}
            </Typography>
            {/* Ortada iki buton (href İngilizce, metin Türkçe) */}
            <Stack
              direction="row"
              spacing={2}
              justifyContent="center"
              sx={{ mt: 1, flexWrap: 'wrap', gap: 2 }}
            >
              <Button
                component={RouterLink}
                to="/admin-panel/create-test"
                size="large"
                sx={{
                  px: { xs: 3.5, sm: 4 },
                  py: { xs: 1.75, sm: 2 },
                  minWidth: 220,
                  minHeight: 56,
                  width: { xs: '100%', sm: 'auto' },
                  borderRadius: 3,
                  textTransform: 'none',
                  fontWeight: 800,
                  fontSize: { xs: 16, sm: 18 },
                  letterSpacing: 0.2,
                  color: 'common.white',
                  background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #ec4899 100%)',
                  boxShadow: '0 10px 28px rgba(99,102,241,0.45)',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #575ce8 0%, #7c4def 50%, #e03e8f 100%)',
                    boxShadow: '0 14px 34px rgba(99,102,241,0.55)',
                    transform: 'translateY(-2px)',
                  },
                }}
              >
                Test Oluştur
              </Button>

              <Button
                component={RouterLink}
                to="/admin-panel/test-results"
                size="large"
                sx={{
                  px: { xs: 3.5, sm: 4 },
                  py: { xs: 1.75, sm: 2 },
                  minWidth: 220,
                  minHeight: 56,
                  width: { xs: '100%', sm: 'auto' },
                  borderRadius: 3,
                  textTransform: 'none',
                  fontWeight: 800,
                  fontSize: { xs: 16, sm: 18 },
                  letterSpacing: 0.2,
                  color: 'common.white',
                  background: 'linear-gradient(135deg, #22d3ee 0%, #0ea5e9 60%, #6366f1 100%)',
                  boxShadow: '0 10px 28px rgba(14,165,233,0.45)',
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #1ec7e1 0%, #0284c7 60%, #575ce8 100%)',
                    boxShadow: '0 14px 34px rgba(14,165,233,0.55)',
                    transform: 'translateY(-2px)',
                  },
                }}
              >
                Test Sonuçları
              </Button>
            </Stack>
            {/* Alt: çıkış */}
            <Button variant="text" color="error" onClick={handleSignOut}>
              Çıkış Yap
            </Button>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}