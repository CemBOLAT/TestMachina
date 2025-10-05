import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  Box, Button, Chip, CircularProgress, Container, Divider, FormControlLabel, Paper, Radio, RadioGroup, Stack, Typography
} from '@mui/material';

function Canvas2DPreview({ image2d }) {
  const { w, h, data } = image2d || {};
  const canvasRef = useRef(null);
  useEffect(() => {
    if (!w || !h || !data || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(w, h);
    let min = 255, max = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = data[y][x] | 0;
        if (v < min) min = v; if (v > max) max = v;
      }
    }
    const range = Math.max(1, max - min);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = data[y][x] | 0;
        const n = Math.round(((v - min) / range) * 255);
        const idx = (y * w + x) * 4;
        imgData.data[idx] = n;
        imgData.data[idx + 1] = n;
        imgData.data[idx + 2] = n;
        imgData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, [w, h, data]);

  if (!w || !h || !data) return null;
  const maxDisplay = 560;
  const scale = Math.min(maxDisplay / w, maxDisplay / h, 4);
  const displayW = Math.round(w * scale);
  const displayH = Math.round(h * scale);
  return (
    <Box sx={{ p: 1, borderRadius: 2, bgcolor: '#fff', boxShadow: '0 6px 20px rgba(0,0,0,0.25)' }}>
      <canvas
        ref={canvasRef}
        width={w}
        height={h}
        style={{ width: `${displayW}px`, height: `${displayH}px`, imageRendering: 'pixelated', display: 'block' }}
      />
    </Box>
  );
}

export default function SubmissionDetail() {
  const { testId, subId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [test, setTest] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const tSnap = await getDoc(doc(db, 'tests', testId));
        const sSnap = await getDoc(doc(db, 'tests', testId, 'submissions', subId));
        if (!active) return;
        if (!tSnap.exists()) {
          setError('Test bulunamadı.');
        } else if (!sSnap.exists()) {
          setError('Gönderim bulunamadı.');
        } else {
          setTest({ id: tSnap.id, ...tSnap.data() });
          setSubmission({ id: sSnap.id, ...sSnap.data() });
          setCurrent(0);
        }
      } catch (e) {
        setError('Veriler yüklenirken hata oluştu.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [testId, subId]);

  const total = useMemo(() => (Array.isArray(test?.questions) ? test.questions.length : 0), [test]);
  const score = useMemo(() => {
    if (!test || !submission) return null;
    const correct = test.questions.reduce((acc, q, i) => acc + (q.correctIndex === (submission.answers?.[i] ?? -1) ? 1 : 0), 0);
    return { correct, total };
  }, [test, submission, total]);

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Container maxWidth="sm" sx={{ py: 6 }}>
        <Typography variant="h6" gutterBottom>Hata</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{error}</Typography>
        <Button variant="outlined" onClick={() => navigate(-1)}>Geri dön</Button>
      </Container>
    );
  }

  const q = test?.questions?.[current];
  const selected = submission?.answers?.[current] ?? -1;

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', px: 2, py: 4,
      background: 'linear-gradient(135deg, #0b1020 0%, #1e1b4b 45%, #3b0764 100%)' }}>
      <Container maxWidth="md">
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Stack spacing={2}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Stack>
                <Typography variant="h6" fontWeight={800}>Gönderim İncelemesi</Typography>
                <Typography variant="body2" color="text.secondary">
                  Test: {test?.title || '-'} · Katılımcı: {submission?.fullName || '-'} · Tarih: {submission?.createdAt?.seconds ? new Date(submission.createdAt.seconds * 1000).toLocaleString() : '-'}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                {score && <Chip color={score.correct >= (total/2) ? 'success' : 'default'} label={`Skor: ${score.correct} / ${total}`} />}
                <Button variant="outlined" color="inherit" onClick={() => navigate(`/admin-panel/test-results/${testId}`)}>Sonuçlara geri dön</Button>
              </Stack>
            </Stack>

            <Divider />

            <Stack direction="row" alignItems="center" spacing={2}>
              <Typography variant="subtitle2" color="text.secondary">Soru {current + 1} / {total}</Typography>
              <Box sx={{ flex: 1 }} />
            </Stack>

            <Typography variant="h6" fontWeight={700}>{q?.text}</Typography>
            {/* Yeni: Cloudinary resmi */}
            {q?.imageUrl && (
              <Box sx={{ my: 2, display: 'flex', justifyContent: 'center' }}>
                <Box
                  component="img"
                  src={q.imageUrl}
                  alt="Soru görseli"
                  sx={{
                    maxWidth: '100%',
                    maxHeight: 360,
                    borderRadius: 2,
                    objectFit: 'contain',
                    backgroundColor: '#fff',
                    p: 1,
                    boxShadow: '0 6px 18px rgba(0,0,0,0.35)'
                  }}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </Box>
            )}
            {/* Eski format fallback */}
            {!q?.imageUrl && q?.image2d && (
              <Box sx={{ my: 2, display: 'flex', justifyContent: 'center' }}>
                <Canvas2DPreview image2d={q.image2d} />
              </Box>
            )}

            <RadioGroup value={selected}>
              {(q?.choices || []).map((c, idx) => {
                const isCorrect = idx === q?.correctIndex;
                const isSelected = idx === selected;
                return (
                  <Box key={idx} sx={{
                    p: 1,
                    borderRadius: 1,
                    bgcolor: isSelected ? (isCorrect ? 'success.light' : 'error.light') : (isCorrect ? 'success.light' : 'transparent'),
                    opacity: isCorrect || isSelected ? 1 : 0.9,
                  }}>
                    <FormControlLabel value={idx} control={<Radio disabled />} label={
                      <Stack direction="row" spacing={1} alignItems="center">
                        <span>{c}</span>
                        {isCorrect && <Chip size="small" color="success" label="Doğru" />}
                        {isSelected && !isCorrect && <Chip size="small" color="error" label="Seçilen" />}
                        {isSelected && isCorrect && <Chip size="small" color="success" label="Seçilen" />}
                      </Stack>
                    } />
                  </Box>
                );
              })}
            </RadioGroup>

            <Stack direction="row" justifyContent="space-between">
              <Button disabled={current === 0} onClick={() => setCurrent((v) => Math.max(0, v - 1))}>Geri</Button>
              <Button disabled={current >= total - 1} variant="contained" onClick={() => setCurrent((v) => Math.min(total - 1, v + 1))}>İleri</Button>
            </Stack>
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}
