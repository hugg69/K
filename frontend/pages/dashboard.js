import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { Container, Typography, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Dialog, DialogTitle, DialogContent, TextField, DialogActions, IconButton, Box } from '@mui/material';
import { Add, Edit, Delete, Refresh } from '@mui/icons-material';
import axios from 'axios';

export default function Dashboard() {
  const [monitors, setMonitors] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [interval, setInterval] = useState(5);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/');
      return;
    }
    fetchMonitors();
  }, []);

  const fetchMonitors = async () => {
    const token = localStorage.getItem('token');
    const response = await axios.get('/api/monitors', {
      headers: { Authorization: token }
    });
    setMonitors(response.data);
  };

  const handleAdd = () => {
    setEditing(null);
    setName('');
    setUrl('');
    setInterval(5);
    setOpen(true);
  };

  const handleEdit = (monitor) => {
    setEditing(monitor);
    setName(monitor.name);
    setUrl(monitor.url);
    setInterval(monitor.interval);
    setOpen(true);
  };

  const handleSave = async () => {
    const token = localStorage.getItem('token');
    if (editing) {
      await axios.put(`/api/monitors/${editing.id}`, { name, url, interval }, {
        headers: { Authorization: token }
      });
    } else {
      await axios.post('/api/monitors', { name, url, interval }, {
        headers: { Authorization: token }
      });
    }
    setOpen(false);
    fetchMonitors();
  };

  const handleDelete = async (id) => {
    const token = localStorage.getItem('token');
    await axios.delete(`/api/monitors/${id}`, {
      headers: { Authorization: token }
    });
    fetchMonitors();
  };

  const handleCheckAll = async () => {
    const token = localStorage.getItem('token');
    await axios.post('/api/monitors/check', {}, {
      headers: { Authorization: token }
    });
    // Wait a moment for checks to complete, then refresh
    setTimeout(() => fetchMonitors(), 2000);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/');
  };

  return (
    <Container>
      <Box sx={{ mt: 4, mb: 2, display: 'flex', justifyContent: 'space-between' }}>
        <Typography variant="h4">Uptime Dashboard</Typography>
        <Button variant="outlined" onClick={handleLogout}>Logout</Button>
      </Box>
      <Button variant="contained" startIcon={<Add />} onClick={handleAdd} sx={{ mb: 2, mr: 2 }}>
        Add Monitor
      </Button>
      <Button variant="outlined" startIcon={<Refresh />} onClick={handleCheckAll} sx={{ mb: 2 }}>
        Check All
      </Button>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>URL</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Response Time (ms)</TableCell>
              <TableCell>Last Check</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {monitors.map((monitor) => (
              <TableRow key={monitor.id}>
                <TableCell>{monitor.name}</TableCell>
                <TableCell>{monitor.url}</TableCell>
                <TableCell style={{ color: monitor.status === 'up' ? 'green' : 'red' }}>{monitor.status}</TableCell>
                <TableCell>{monitor.response_time}</TableCell>
                <TableCell>{monitor.last_check}</TableCell>
                <TableCell>
                  <IconButton onClick={() => handleEdit(monitor)}><Edit /></IconButton>
                  <IconButton onClick={() => handleDelete(monitor.id)}><Delete /></IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>{editing ? 'Edit Monitor' : 'Add Monitor'}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Name"
            fullWidth
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            margin="dense"
            label="URL"
            fullWidth
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <TextField
            margin="dense"
            label="Interval (minutes)"
            type="number"
            fullWidth
            value={interval}
            onChange={(e) => setInterval(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSave}>Save</Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}