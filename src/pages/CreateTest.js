import { useState } from 'react';
import {
  AppBar, Toolbar, Box, Container, Paper, Stack, Typography,
  TextField, Grid, Button, Divider, Alert, Chip, Grow, Zoom
} from '@mui/material';
import ArrowBackIosNew from '@mui/icons-material/ArrowBackIosNew';
import Logout from '@mui/icons-material/Logout';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ContentCopy from '@mui/icons-material/ContentCopy';
import { useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { db } from '../firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import QuestionsSection from './createTest/components/QuestionsSection';

const abc = ['A', 'B', 'C', 'D'];
const generateCode = (len = 8) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
};

const toLocalInputValue = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const newQuestion = () => ({
  id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
  text: '',
  choiceCount: 4,
  choices: ['', '', '', ''],
  correctIndex: -1,
  imageUrl: '',
  imagePreview: '',
  uploading: false,
  uploadProgress: 0,
  uploadError: ''
});

export default function CreateTestPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const now = new Date();
  const [startAt, setStartAt] = useState(toLocalInputValue(new Date(now.getTime() + 5 * 60 * 1000)));
  const [endAt, setEndAt] = useState(toLocalInputValue(new Date(now.getTime() + 60 * 60 * 1000)));
  const [questions, setQuestions] = useState([newQuestion()]);
  const [resultUrl, setResultUrl] = useState('');
  const [validationError, setValidationError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const addQuestion = () => setQuestions(qs => [...qs, newQuestion()]);
  const removeQuestion = (id) => setQuestions(qs => qs.filter(q => q.id !== id));
  const updateQuestion = (id, patch) =>
    setQuestions(qs => qs.map(q => (q.id === id ? { ...q, ...patch } : q)));

  const handleChoiceCount = (id, count) => {
    setQuestions(qs => qs.map(q => {
      if (q.id !== id) return q;
      const c = Math.max(2, Math.min(4, Number(count)));
      const next = q.choices.slice(0, c);
      while (next.length < c) next.push('');
      const nextCorrect = q.correctIndex >= 0 && q.correctIndex < c ? q.correctIndex : -1;
      return { ...q, choiceCount: c, choices: next, correctIndex: nextCorrect };
    }));
  };

  const finishTest = async () => {
    setSubmitted(true);
    const trim = (s) => (s || '').trim();
    if (!title.trim()) { setValidationError('Başlık gerekli.'); return; }
    if (!desc.trim()) { setValidationError('Açıklama gerekli.'); return; }
    if (questions.length === 0) { setValidationError('En az bir soru ekleyin.'); return; }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) { setValidationError(`Soru ${i + 1} metni boş.`); return; }
      for (let c = 0; c < q.choiceCount; c++) {
        if (!q.choices[c].trim()) { setValidationError(`Soru ${i + 1} Şık ${abc[c]} boş.`); return; }
      }
      if (q.correctIndex < 0) { setValidationError(`Soru ${i + 1} doğru şık seçilmedi.`); return; }
      if (q.uploading) { setValidationError(`Soru ${i + 1} görseli henüz yükleniyor.`); return; }
      if (q.uploadError) { setValidationError(`Soru ${i + 1} görsel yükleme hatası var.`); return; }
    }
    setValidationError('');

    const code = generateCode();
    const processedQuestions = questions.map(q => ({
      text: trim(q.text),
      choices: q.choices.slice(0, q.choiceCount).map(c => trim(c)),
      correctIndex: q.correctIndex,
      imageUrl: q.imageUrl || null
    }));

    const payload = {
      title: trim(title),
      description: trim(desc),
      code,
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser ? auth.currentUser.uid : null,
      startAt: startAt ? new Date(startAt) : null,
      endAt: endAt ? new Date(endAt) : null,
      questions: processedQuestions
    };

    try {
      const approxBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
      if (approxBytes > 950 * 1024) {
        setValidationError('Doküman çok büyük (limit aşıldı).'); return;
      }
    } catch (_) {}

    try {
      const docRef = await addDoc(collection(db, 'tests'), payload);
      setResultUrl(`${window.location.origin}/t/${docRef.id}`);
    } catch (err) {
      console.error(err);
      setValidationError('Kayıt sırasında hata oluştu.');
    }
  };

  const handleBack = () => navigate(-1);
  const handleSignOut = async () => {
    try { await signOut(auth); navigate('/admin-login', { replace: true }); } catch {}
  };

  return (
    <Box sx={{
      minHeight: '100vh',
      display: 'flex',
      justifyContent: 'center',
      px: 2, py: 4,
      background: 'linear-gradient(135deg,#0b1020 0%,#1e1b4b 45%,#3b0764 100%)'
    }}>
      <AppBar position="fixed" elevation={0} sx={{ background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(8px)' }}>
        <Toolbar>
          <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
            <Button onClick={handleBack} startIcon={<ArrowBackIosNew />} variant="outlined" size="small">Geri</Button>
            <Button onClick={handleSignOut} startIcon={<Logout />} variant="outlined" size="small">Çıkış</Button>
          </Box>
        </Toolbar>
      </AppBar>
      <Container maxWidth="md" sx={{ mt: { xs: 9, md: 11 }, mb: 4 }}>
        <Grow in appear timeout={400}>
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Stack spacing={3}>
              <Typography variant="h4" fontWeight={800}>Test Oluştur</Typography>
              <TextField label="Test Başlığı" value={title} onChange={e => setTitle(e.target.value)}
                         required error={submitted && !title.trim()} helperText={submitted && !title.trim() ? 'Zorunlu' : ''} />
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}>
                  <TextField label="Test Açıklaması" value={desc} onChange={e => setDesc(e.target.value)}
                             multiline minRows={3} required
                             error={submitted && !desc.trim()} helperText={submitted && !desc.trim() ? 'Zorunlu' : ''} fullWidth />
                </Grid>
                <Grid item xs={12} md={3}>
                  <TextField label="Başlangıç" type="datetime-local" value={startAt} onChange={e => setStartAt(e.target.value)} fullWidth />
                </Grid>
                <Grid item xs={12} md={3}>
                  <TextField label="Bitiş" type="datetime-local" value={endAt} onChange={e => setEndAt(e.target.value)} fullWidth />
                </Grid>
              </Grid>
              <Divider />
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography variant="h6" fontWeight={700}>Sorular</Typography>
                <Chip label={`Toplam: ${questions.length}`} />
              </Stack>
              {validationError && <Alert severity="error">{validationError}</Alert>}
              <QuestionsSection
                questions={questions}
                onAdd={addQuestion}
                onRemove={removeQuestion}
                onUpdate={updateQuestion}
                onChoiceCountChange={handleChoiceCount}
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="flex-end">
                <Button onClick={addQuestion} variant="contained">Soru Ekle</Button>
                <Button onClick={finishTest} startIcon={<CheckCircle />} variant="contained" color="success">
                  Testi Bitir
                </Button>
              </Stack>
              {resultUrl && (
                <Zoom in>
                  <Alert severity="success"
                         action={<Button color="inherit" size="small" startIcon={<ContentCopy />} onClick={() => navigator.clipboard.writeText(resultUrl)}>Kopyala</Button>}>
                    Test oluşturuldu: <a href={resultUrl} target="_blank" rel="noreferrer">{resultUrl}</a>
                  </Alert>
                </Zoom>
              )}
            </Stack>
          </Paper>
        </Grow>
      </Container>
    </Box>
  );
}
