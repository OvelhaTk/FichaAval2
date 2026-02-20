const express = require('express');
const IncidentController = require('./incident.controller');
const router = express.Router();

router.post('/', IncidentController.create);
router.get('/', IncidentController.list);
router.patch('/:id/status', IncidentController.updateStatus);

module.exports = router;