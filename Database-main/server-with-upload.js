const jsonServer = require('json-server');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const express = require('express');

// Create Express app
const app = express();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, 'avatar-' + uniqueSuffix + extension);
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: function (req, file, cb) {
    // Only allow image files
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// Enable CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

// Add body parser for JSON
app.use(express.json());

// Serve uploaded files statically
app.use('/uploads', express.static(uploadsDir));

// Waiting Candidates API Endpoints (BEFORE json-server)
app.post('/meetings/:meetingId/waiting-candidates', (req, res) => {
  const { meetingId } = req.params;
  const candidateData = req.body;
  
  const dbPath = path.join(__dirname, 'database.json');
  let db;
  
  try {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    return res.status(500).json({ error: 'Failed to read database' });
  }
  
  // Initialize waitingCandidates if it doesn't exist
  if (!db.waitingCandidates) {
    db.waitingCandidates = [];
  }
  
  // Check if candidate already exists for this meeting
  const existingIndex = db.waitingCandidates.findIndex(
    c => c.meetingId === meetingId && c.candidateId === candidateData.candidateId
  );
  
  if (existingIndex !== -1) {
    // Update existing candidate
    db.waitingCandidates[existingIndex] = {
      ...db.waitingCandidates[existingIndex],
      ...candidateData,
      meetingId,
      updatedAt: new Date().toISOString()
    };
  } else {
    // Add new candidate
    const newCandidate = {
      id: Date.now().toString(),
      meetingId,
      ...candidateData,
      createdAt: new Date().toISOString()
    };
    db.waitingCandidates.push(newCandidate);
  }
  
  try {
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    res.json({ success: true, message: 'Candidate registered successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save to database' });
  }
});

app.get('/meetings/:meetingId/waiting-candidates', (req, res) => {
  const { meetingId } = req.params;
  
  const dbPath = path.join(__dirname, 'database.json');
  let db;
  
  try {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    return res.status(500).json({ error: 'Failed to read database' });
  }
  
  if (!db.waitingCandidates) {
    return res.json([]);
  }
  
  const candidates = db.waitingCandidates.filter(c => c.meetingId === meetingId);
  res.json(candidates);
});

app.get('/meetings/:meetingId/waiting-candidates/:candidateId', (req, res) => {
  const { meetingId, candidateId } = req.params;
  
  const dbPath = path.join(__dirname, 'database.json');
  let db;
  
  try {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    return res.status(500).json({ error: 'Failed to read database' });
  }
  
  if (!db.waitingCandidates) {
    return res.status(404).json({ error: 'Candidate not found' });
  }
  
  const candidate = db.waitingCandidates.find(
    c => c.meetingId === meetingId && c.candidateId === candidateId
  );
  
  if (!candidate) {
    return res.status(404).json({ error: 'Candidate not found' });
  }
  
  res.json(candidate);
});

app.patch('/meetings/:meetingId/waiting-candidates/:candidateId', (req, res) => {
  const { meetingId, candidateId } = req.params;
  const updateData = req.body;
  
  const dbPath = path.join(__dirname, 'database.json');
  let db;
  
  try {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    return res.status(500).json({ error: 'Failed to read database' });
  }
  
  if (!db.waitingCandidates) {
    return res.status(404).json({ error: 'Candidate not found' });
  }
  
  const candidateIndex = db.waitingCandidates.findIndex(
    c => c.meetingId === meetingId && c.candidateId === candidateId
  );
  
  if (candidateIndex === -1) {
    return res.status(404).json({ error: 'Candidate not found' });
  }
  
  // Update candidate
  db.waitingCandidates[candidateIndex] = {
    ...db.waitingCandidates[candidateIndex],
    ...updateData,
    updatedAt: new Date().toISOString()
  };
  
  try {
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    res.json(db.waitingCandidates[candidateIndex]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to save to database' });
  }
});

app.delete('/meetings/:meetingId/waiting-candidates/:candidateId', (req, res) => {
  const { meetingId, candidateId } = req.params;
  
  const dbPath = path.join(__dirname, 'database.json');
  let db;
  
  try {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    return res.status(500).json({ error: 'Failed to read database' });
  }
  
  if (!db.waitingCandidates) {
    return res.status(404).json({ error: 'Candidate not found' });
  }
  
  const candidateIndex = db.waitingCandidates.findIndex(
    c => c.meetingId === meetingId && c.candidateId === candidateId
  );
  
  if (candidateIndex === -1) {
    return res.status(404).json({ error: 'Candidate not found' });
  }
  
  // Remove candidate
  db.waitingCandidates.splice(candidateIndex, 1);
  
  try {
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    res.json({ success: true, message: 'Candidate removed successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save to database' });
  }
});

// Handle avatar upload for candidates
app.patch('/candidates/:id', upload.single('avatar'), (req, res) => {
  const candidateId = req.params.id;
  
  // Read the database
  const dbPath = path.join(__dirname, 'database.json');
  let db;
  
  try {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (error) {
    return res.status(500).json({ error: 'Failed to read database' });
  }
  
  // Find the candidate
  const candidateIndex = db.candidates.findIndex(c => c.id == candidateId);
  
  if (candidateIndex === -1) {
    return res.status(404).json({ error: 'Candidate not found' });
  }
  
  let candidate = db.candidates[candidateIndex];
  
  // If file was uploaded, update avatar
  if (req.file) {
    // Delete old avatar file if it exists
    if (candidate.avatar && candidate.avatar.startsWith('http://localhost:5000/uploads/')) {
      const oldFilename = candidate.avatar.split('/').pop();
      const oldFilePath = path.join(uploadsDir, oldFilename);
      if (fs.existsSync(oldFilePath)) {
        fs.unlinkSync(oldFilePath);
      }
    }
    
    // Set new avatar URL
    candidate.avatar = `http://localhost:5000/uploads/${req.file.filename}`;
  }
  
  // Update other fields if provided in body
  if (req.body) {
    Object.keys(req.body).forEach(key => {
      if (key !== 'avatar') { // Don't override avatar if file was uploaded
        candidate[key] = req.body[key];
      }
    });
  }
  
  // Save back to database
  try {
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
    res.json(candidate);
  } catch (error) {
    res.status(500).json({ error: 'Failed to save to database' });
  }
});

// Use json-server for other routes
const router = jsonServer.router('database.json');
const middlewares = jsonServer.defaults();

app.use(middlewares);

/* ------------------------------------------------------------------
 * THONG BAO TU DONG
 * Moi luong (ung vien, nha tuyen dung, admin) deu di qua server, nen tao
 * thong bao o day thay vi rai rac o tung trang frontend.
 * ------------------------------------------------------------------ */
const sameId = (a, b) => a != null && b != null && String(a) === String(b);

const findJob = (jobId) => router.db.get('jobs').find(j => sameId(j.id, jobId)).value();
const companyNameOf = (employerUserId) => {
  const emp = router.db.get('employers').find(e => sameId(e.userId, employerUserId)).value();
  return (emp && emp.companyName) || '';
};
const candidateNameOf = (app) => {
  const c = router.db.get('candidates').find(x => sameId(x.userId, app.candidateId)).value();
  const full = c ? `${c.firstName || ''} ${c.lastName || ''}`.trim() : '';
  if (full) return full;
  if (app.fullName) return app.fullName;
  const u = router.db.get('users').find(x => sameId(x.id, app.candidateId)).value();
  return (u && (u.name || u.email)) || 'Một ứng viên';
};
// Ten vi tri: lay tu tin dang con, neu tin da bi xoa thi lay tu ban chup trong don
const jobTitleOf = (app) => {
  const job = findJob(app.jobId);
  return (job && job.title) || (app.jobSnapshot && app.jobSnapshot.title) || 'vị trí đã ứng tuyển';
};

const pushNotification = ({ recipient, type, title, message, link, data = {} }) => {
  if (!recipient) return;
  const now = new Date().toISOString();
  router.db.get('notifications').push({
    id: `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    recipient: String(recipient),
    type, title, message, link,
    read: false,
    createdAt: now,
    updatedAt: now,
    data,
  }).write();
};

// Noi dung thong bao gui ung vien khi nha tuyen dung doi trang thai don
const STATUS_NOTIFY = {
  reviewing: {
    title: 'Hồ sơ đang được xem xét',
    msg: (job, company) => `${company || 'Nhà tuyển dụng'} đang xem xét hồ sơ của bạn cho vị trí ${job}.`,
  },
  interviewing: {
    title: 'Bạn được mời phỏng vấn',
    msg: (job, company) => `Chúc mừng! ${company || 'Nhà tuyển dụng'} mời bạn phỏng vấn vị trí ${job}. Hãy kiểm tra email để biết lịch hẹn.`,
  },
  offered: {
    title: 'Bạn nhận được đề nghị công việc',
    msg: (job, company) => `${company || 'Nhà tuyển dụng'} gửi đề nghị công việc cho vị trí ${job}.`,
  },
  hired: {
    title: 'Chúc mừng, bạn đã trúng tuyển',
    msg: (job, company) => `Bạn đã trúng tuyển vị trí ${job}${company ? ` tại ${company}` : ''}.`,
  },
  rejected: {
    title: 'Kết quả ứng tuyển',
    msg: (job, company) => `Rất tiếc, hồ sơ của bạn cho vị trí ${job}${company ? ` tại ${company}` : ''} chưa phù hợp ở thời điểm này. Cảm ơn bạn đã quan tâm.`,
  },
};

// Ghi nho trang thai + lich phong van CU cua don truoc khi json-server cap nhat
app.use('/applications/:id', (req, res, next) => {
  if (req.method === 'PATCH' || req.method === 'PUT') {
    const old = router.db.get('applications').find(a => sameId(a.id, req.params.id)).value();
    req.oldApplicationStatus = old ? old.status : undefined;
    req.oldInterviewAt = old && old.interview ? old.interview.scheduledAt : undefined;
  }
  next();
});

// "14:30, Thứ Hai 15/12/2026" theo gio Viet Nam
const formatVnDateTime = (iso) => {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const opt = { timeZone: 'Asia/Ho_Chi_Minh' };
  const time = d.toLocaleTimeString('vi-VN', { ...opt, hour: '2-digit', minute: '2-digit' });
  const day = d.toLocaleDateString('vi-VN', { ...opt, weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${time}, ${day}`;
};

// Ung vien co ky nang trung voi tin (khong phan biet hoa thuong)
const matchCandidatesBySkills = (job) => {
  const jobSkills = (Array.isArray(job.skills) ? job.skills : [])
    .map(s => String(typeof s === 'object' ? (s.name || '') : s).trim().toLowerCase())
    .filter(Boolean);
  if (jobSkills.length === 0) return [];
  return router.db.get('candidates').value()
    .map((c) => {
      const mine = (Array.isArray(c.skills) ? c.skills : [])
        .map(s => String(typeof s === 'object' ? (s.name || '') : s).trim());
      const matched = mine.filter(s => jobSkills.includes(s.toLowerCase()));
      return { candidate: c, matched };
    })
    .filter(x => x.candidate.userId && x.matched.length > 0);
};

// Sau khi json-server ghi xong -> tao thong bao tuong ung
router.render = (req, res) => {
  const data = res.locals.data;
  try {
    const isApplications = /^\/applications(\/|$)/.test(req.path);
    const ok = res.statusCode >= 200 && res.statusCode < 300;

    // 0) Nha tuyen dung dang tin moi -> bao ung vien co ky nang phu hop
    if (req.method === 'POST' && /^\/jobs\/?$/.test(req.path) && ok && data && data.id
        && (data.status || 'active') === 'active') {
      const company = data.companyName || companyNameOf(data.employerId);
      matchCandidatesBySkills(data).forEach(({ candidate, matched }) => {
        pushNotification({
          recipient: candidate.userId,
          type: 'job_posted',
          title: 'Việc làm mới phù hợp với bạn',
          message: `${data.title}${company ? ` tại ${company}` : ''}${data.location ? ` (${data.location})` : ''}. Khớp kỹ năng: ${matched.slice(0, 4).join(', ')}.`,
          link: `/jobs/${data.id}`,
          data: { jobId: data.id, matchedSkills: matched },
        });
      });
    }

    if (isApplications && ok && data && data.id) {
      // 1) Ung vien nop don -> bao nha tuyen dung
      if (req.method === 'POST') {
        const job = findJob(data.jobId);
        if (job) {
          pushNotification({
            recipient: job.employerId,
            type: 'application_received',
            title: data.reappliedAt ? 'Ứng viên nộp lại hồ sơ' : 'Đơn ứng tuyển mới',
            message: `${candidateNameOf(data)} vừa ứng tuyển vị trí ${job.title}.`,
            link: `/employer/applications/${data.id}`,
            data: { applicationId: data.id, jobId: job.id },
          });
        }
      }

      // 2a) Lich phong van moi / doi lich -> bao ung vien kem chi tiet
      const isUpdate = req.method === 'PATCH' || req.method === 'PUT';
      const newInterviewAt = data.interview && data.interview.scheduledAt;
      const interviewNotified = isUpdate && newInterviewAt && newInterviewAt !== req.oldInterviewAt;
      if (interviewNotified) {
        const job = findJob(data.jobId);
        const company = job ? companyNameOf(job.employerId) : (data.jobSnapshot && data.jobSnapshot.companyName);
        const iv = data.interview;
        const where = iv.mode === 'online'
          ? `Online${iv.location ? ` (${iv.location})` : ''}`
          : `Trực tiếp${iv.location ? ` tại ${iv.location}` : ''}`;
        pushNotification({
          recipient: data.candidateId,
          type: 'interview_scheduled',
          title: req.oldInterviewAt ? 'Lịch phỏng vấn đã thay đổi' : 'Bạn có lịch phỏng vấn',
          message: `${company || 'Nhà tuyển dụng'} hẹn phỏng vấn vị trí ${jobTitleOf(data)} lúc ${formatVnDateTime(newInterviewAt)}. Hình thức: ${where}.`,
          link: `/candidate/applications/${data.id}`,
          data: { applicationId: data.id, jobId: data.jobId, interview: iv },
        });
      }

      // 2b) Trang thai don thay doi
      // (chuyen sang "interviewing" ma da gui lich o tren thi khong bao trung lan nua)
      if (isUpdate && data.status && data.status !== req.oldApplicationStatus
          && !(data.status === 'interviewing' && interviewNotified)) {
        const job = findJob(data.jobId);
        const jobTitle = jobTitleOf(data);

        if (data.status === 'withdrawn') {
          // Ung vien rut ho so -> bao nha tuyen dung
          if (job) {
            pushNotification({
              recipient: job.employerId,
              type: 'application_withdrawn',
              title: 'Ứng viên đã rút hồ sơ',
              message: `${candidateNameOf(data)} đã rút hồ sơ ứng tuyển vị trí ${jobTitle}.`,
              link: `/employer/applications/${data.id}`,
              data: { applicationId: data.id, jobId: data.jobId },
            });
          }
        } else if (STATUS_NOTIFY[data.status]) {
          // Nha tuyen dung doi trang thai -> bao ung vien
          const cfg = STATUS_NOTIFY[data.status];
          const company = job ? companyNameOf(job.employerId) : (data.jobSnapshot && data.jobSnapshot.companyName);
          pushNotification({
            recipient: data.candidateId,
            type: 'application_status_changed',
            title: cfg.title,
            message: cfg.msg(jobTitle, company),
            link: `/candidate/applications/${data.id}`,
            data: { applicationId: data.id, jobId: data.jobId, status: data.status },
          });
        }
      }
    }
  } catch (err) {
    // Loi tao thong bao khong duoc lam hong request chinh
    console.error('Notification hook error:', err);
  }
  res.jsonp(data);
};

/* ------------------------------------------------------------------
 * XOA TIN TUYEN DUNG
 * Khong xoa don ung tuyen cua ung vien. Truoc khi xoa tin, chup lai thong tin
 * tin (ten, cong ty, dia diem, luong) vao tung don + danh dau jobDeleted, de
 * ung vien van xem duoc lich su va biet tin da bi go. Gui thong bao cho cac
 * ung vien con dang cho ket qua.
 * ------------------------------------------------------------------ */
app.delete('/jobs/:id', (req, res, next) => {
  const job = findJob(req.params.id);
  if (!job) return next(); // de handler chung tra 404

  const now = new Date().toISOString();
  const companyName = companyNameOf(job.employerId);
  const snapshot = {
    id: job.id,
    title: job.title,
    companyName,
    employerId: job.employerId,
    location: job.location,
    salary: job.salary,
    jobType: job.jobType,
  };
  const ACTIVE = ['pending', 'reviewing', 'interviewing', 'offered'];

  router.db.get('applications')
    .filter(a => sameId(a.jobId, job.id))
    .value()
    .forEach((a) => {
      router.db.get('applications')
        .find(x => sameId(x.id, a.id))
        .assign({ jobSnapshot: snapshot, jobDeleted: true, jobDeletedAt: now })
        .write();

      if (ACTIVE.includes(a.status)) {
        pushNotification({
          recipient: a.candidateId,
          type: 'job_removed',
          title: 'Tin tuyển dụng đã ngừng',
          message: `Tin "${job.title}"${companyName ? ` của ${companyName}` : ''} đã bị gỡ. Đơn ứng tuyển của bạn vẫn được lưu để xem lại.`,
          link: `/candidate/applications/${a.id}`,
          data: { applicationId: a.id, jobId: job.id },
        });
      }
    });

  // Tin da xoa thi bo khoi danh sach "viec da luu" cua ung vien
  router.db.get('savedJobs').remove(s => sameId(s.jobId, job.id)).write();

  next(); // handler DELETE chung ben duoi xoa chinh ban ghi job
});

// DELETE chi xoa DUNG 1 ban ghi.
// json-server 0.17 sau moi lenh DELETE se quet ca DB va xoa moi ban ghi co
// truong "xxxId" khong tro toi id nao trong bang "xxxs" (cascade). O DB nay
// jobs.employerId / applications.candidateId luu id cua USER chu khong phai id
// trong bang employers / candidates, nen xoa 1 tin bat ky (ke ca 1 thong bao)
// la xoa sach toan bo jobs, applications, savedJobs, searchHistory...
app.delete('/:resource/:id', (req, res, next) => {
  const { resource, id } = req.params;
  const collection = router.db.get(resource);
  if (!Array.isArray(collection.value())) return next();

  const item = collection.find(doc => String(doc.id) === String(id)).value();
  if (!item) return res.status(404).json({});

  collection.remove(doc => String(doc.id) === String(id)).write();
  res.status(200).json({});
});

app.use(router);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Uploads will be served from: http://localhost:${PORT}/uploads/`);
}); 