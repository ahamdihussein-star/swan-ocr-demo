const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const claims = new Map();

// Generate upload link
app.post('/api/claim/new', (req, res) => {
    const sessionId = 'CLM-' + Date.now().toString(36).toUpperCase() + 
                      Math.random().toString(36).substr(2, 4).toUpperCase();
    
    claims.set(sessionId, {
        sessionId,
        status: 'pending',
        createdAt: new Date().toISOString()
    });

    const baseUrl = process.env.RAILWAY_PUBLIC_DOMAIN 
        ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
        : `http://localhost:${PORT}`;
    
    res.json({
        success: true,
        sessionId,
        uploadUrl: `${baseUrl}?session=${sessionId}`
    });
});

// Get claim data
app.get('/api/claim/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    const claim = claims.get(sessionId);

    if (!claim) {
        return res.json({
            success: false,
            status: 'not_found',
            message: 'No claim found for this session'
        });
    }

    if (claim.status === 'pending') {
        return res.json({
            success: true,
            status: 'pending',
            message: 'Customer has started but not submitted yet'
        });
    }

    res.json({
        success: true,
        status: 'submitted',
        claimData: {
            sessionId: claim.sessionId,
            customerName: claim.customerName,
            policyNumber: claim.policyNumber,
            vehicleRegistration: claim.vehicleRegistration,
            phoneNumber: claim.phoneNumber,
            description: claim.description,
            damagePhotoCount: claim.damageImages?.length || 0
        }
    });
});

// Update claim
app.post('/api/claim/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    claims.set(sessionId, { ...claims.get(sessionId), ...req.body });
    res.json({ success: true });
});

// Finalize claim
app.post('/api/claim/:sessionId/finalize', (req, res) => {
    const { sessionId } = req.params;
    const { claimReference } = req.body;
    const claim = claims.get(sessionId);
    
    if (!claim) return res.status(404).json({ success: false });
    
    claims.set(sessionId, { ...claim, claimReference, status: 'finalized' });
    res.json({ success: true, claimReference });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'healthy', claims: claims.size });
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
