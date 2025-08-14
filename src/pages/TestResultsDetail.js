import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link as RouterLink } from 'react-router-dom';
import {
  Box, Container, Paper, Typography, Stack, Button, CircularProgress, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Pagination, Chip, Link, TableSortLabel
} from '@mui/material';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { signOut } from 'firebase/auth';

export default function TestResultsDetail() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const [test, setTest] = useState(null);
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const perPage = 10;
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const tSnap = await getDoc(doc(db, 'tests', testId));
        const tData = tSnap.exists() ? { id: tSnap.id, ...tSnap.data() } : null;
        const sSnap = await getDocs(collection(db, 'tests', testId, 'submissions'));
        const sData = sSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (active) {
          setTest(tData);
          setSubs(sData);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [testId]);

  const sortedSubs = useMemo(() => {
    const arr = [...subs];
    arr.sort((a, b) => {
      const toTime = (s) => (s?.seconds ? s.seconds * 1000 : 0);
      const totalA = a.total ?? (Array.isArray(a.answers) ? a.answers.length : 0);
      const totalB = b.total ?? (Array.isArray(b.answers) ? b.answers.length : 0);
      const pctA = totalA > 0 ? (a.score ?? 0) / totalA : 0;
      const pctB = totalB > 0 ? (b.score ?? 0) / totalB : 0;
      const getVal = (x) => {
        switch (sortBy) {
          case 'name': return (x.fullName || '').toLowerCase();
          case 'pct': return sortDir === 'asc' ? pctA : pctB; // will be handled after
          case 'score': return x.score ?? 0;
          case 'total': return totalA; // same note
          case 'createdAt': return toTime(x.createdAt);
          default: return toTime(x.createdAt);
        }
      };
      if (sortBy === 'pct') {
        if (pctA < pctB) return sortDir === 'asc' ? -1 : 1;
        if (pctA > pctB) return sortDir === 'asc' ? 1 : -1;
        return 0;
      }
      if (sortBy === 'total') {
        if (totalA < totalB) return sortDir === 'asc' ? -1 : 1;
        if (totalA > totalB) return sortDir === 'asc' ? 1 : -1;
        return 0;
      }
      const va = getVal(a); const vb = getVal(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'string' && typeof vb === 'string') return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [subs, sortBy, sortDir]);
  const pageCount = Math.max(1, Math.ceil(sortedSubs.length / perPage));
  const pageRows = useMemo(() => sortedSubs.slice((page - 1) * perPage, page * perPage), [sortedSubs, page]);

  const makeSortHandler = (key) => () => {
    setPage(1);
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', px: 2, py: 4,
      background: 'linear-gradient(135deg, #0b1020 0%, #1e1b4b 45%, #3b0764 100%)' }}>
      <Container maxWidth="lg">
        <Paper sx={{ p: 2.5, borderRadius: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Stack>
              <Typography variant="h6" fontWeight={800}>Test Detayı</Typography>
              {test && (
                <Typography variant="body2" color="text.secondary">
                  <Link component={RouterLink} to={`/t/${test.id}`} target="_blank" rel="noreferrer" underline="hover">/t/{test.id}</Link>
                  {' · '}Başlık: {test.title || '-'} · Başlangıç: {test.startAt ? new Date(test.startAt.seconds ? test.startAt.seconds * 1000 : test.startAt).toLocaleString() : '-'} · Bitiş: {test.endAt ? new Date(test.endAt.seconds ? test.endAt.seconds * 1000 : test.endAt).toLocaleString() : '-'}
                </Typography>
              )}
            </Stack>
            <Stack direction="row" spacing={1}>
              {loading && <CircularProgress size={20} />}
              <Button variant="outlined" color="inherit" onClick={() => navigate('/admin-panel/test-results')}>Geri Gel</Button>
              <Button variant="contained" color="error" onClick={async () => { await signOut(auth); navigate('/admin-login'); }}>Çıkış Yap</Button>
            </Stack>
          </Stack>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sortDirection={sortBy==='name'?sortDir:false}>
                    <TableSortLabel active={sortBy==='name'} direction={sortBy==='name'?sortDir:'asc'} onClick={makeSortHandler('name')}>
                      İsim Soyisim
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='pct'?sortDir:false}>
                    <TableSortLabel active={sortBy==='pct'} direction={sortBy==='pct'?sortDir:'asc'} onClick={makeSortHandler('pct')}>
                      Başarı Oranı
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='score'?sortDir:false}>
                    <TableSortLabel active={sortBy==='score'} direction={sortBy==='score'?sortDir:'asc'} onClick={makeSortHandler('score')}>
                      Doğru / Toplam
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='createdAt'?sortDir:false}>
                    <TableSortLabel active={sortBy==='createdAt'} direction={sortBy==='createdAt'?sortDir:'asc'} onClick={makeSortHandler('createdAt')}>
                      Tarih
                    </TableSortLabel>
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((s) => {
                  const total = s.total ?? (Array.isArray(s.answers) ? s.answers.length : 0);
                  const score = s.score ?? 0;
                  const pct = total > 0 ? (score / total) * 100 : 0;
                  return (
                    <TableRow
                      key={s.id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/admin-panel/test-results/${testId}/submissions/${s.id}`)}
                    >
                      <TableCell>{s.fullName || '-'}</TableCell>
                      <TableCell><Chip label={`${pct.toFixed(1)}%`} color={pct >= 50 ? 'success' : 'default'} size="small" /></TableCell>
                      <TableCell>{score} / {total}</TableCell>
                      <TableCell>{s.createdAt?.seconds ? new Date(s.createdAt.seconds * 1000).toLocaleString() : '-'}</TableCell>
                    </TableRow>
                  );
                })}
                {!loading && subs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography variant="body2" color="text.secondary">Henüz katılım yok.</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ display: 'flex', justifyContent: 'flex-start', mt: 2 }}>
            <Pagination
              count={pageCount}
              page={page}
              onChange={(_, p) => setPage(p)}
              color="primary"
              size="small"
              showFirstButton
              showLastButton
            />
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
