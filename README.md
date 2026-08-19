# 📝 Online Examination System v2.0
### 3-Role: Admin · Teacher · Student

---

## 🚀 Quick Start (VS Code + MongoDB)

### Prerequisites
- Node.js v18+ — https://nodejs.org
- MongoDB Community — https://www.mongodb.com/try/download/community
- VS Code — https://code.visualstudio.com

---

### Step 1 — Clone / Extract the Project

```
online-exam-system/
├── server/          ← Node.js + Express backend
└── client/          ← Pure HTML/CSS/JS frontend
```

---

### Step 2 — Install Backend Dependencies

Open terminal in VS Code (`Ctrl + \``) and run:

```bash
cd server
npm install
```

---

### Step 3 — Configure Environment

Copy the example file and edit it:

```bash
cp .env.example .env
```

Open `.env` and set:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/oes_v2
JWT_SECRET=your_very_secret_key_change_this
JWT_EXPIRE=7d

# Creates default admin on first run
SEED_ADMIN=true
ADMIN_EMAIL=admin@oes.com
ADMIN_PASSWORD=Admin@123
ADMIN_NAME=Super Admin
```

---

### Step 4 — Start MongoDB

**Windows:**
```bash
net start MongoDB
```
Or open MongoDB Compass and connect to `mongodb://localhost:27017`

**Mac/Linux:**
```bash
brew services start mongodb-community
# OR
mongod --dbpath /data/db
```

---

### Step 5 — Start the Server

```bash
cd server
npm run dev      # development (auto-reload)
# OR
npm start        # production
```

You should see:
```
✅ MongoDB connected
✅ Default admin created: admin@oes.com
🚀 Server → http://localhost:5000
```

---

### Step 6 — Open in Browser

Visit: **http://localhost:5000**

---

## 🔐 Default Credentials

| Role    | Email            | Password   |
|---------|------------------|------------|
| Admin   | admin@oes.com    | Admin@123  |

> Teachers and Students register themselves.  
> **Teacher accounts require Admin approval before they can log in.**

---

## 👥 Role Guide

### 👨‍💼 Admin (`/pages/admin/dashboard.html`)
- View system-wide stats (users, exams, results)
- Approve / Reject teacher registrations
- Create, disable, delete any user
- Monitor all exams and change their status
- View all student results
- Full activity/audit log

### 👨‍🏫 Teacher (`/pages/teacher/dashboard.html`)
- Create and manage own exams (draft → publish)
- Add questions: MCQ, True/False, Descriptive, Fill-in-blank
- Set duration, passing marks, schedule, negative marking
- View and export student results per exam
- Grade descriptive answers manually
- View leaderboard per exam

### 👨‍🎓 Student (`/pages/student/dashboard.html`)
- Browse and search published exams
- Take timed exams with auto-submit
- Anti-cheat: tab switch detection, copy-paste disabled
- View instant results (MCQ) + pending (descriptive)
- Performance dashboard and history

---

## 📁 Project Structure

```
online-exam-system/
├── server/
│   ├── server.js              ← Entry point
│   ├── .env                   ← Your config (create from .env.example)
│   ├── package.json
│   ├── models/
│   │   ├── User.js            ← Admin/Teacher/Student
│   │   ├── Exam.js
│   │   ├── Question.js
│   │   ├── Result.js
│   │   └── Activity.js        ← Audit log
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── adminController.js
│   │   ├── teacherController.js
│   │   └── studentController.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── admin.js
│   │   ├── teacher.js
│   │   └── student.js
│   └── middleware/
│       └── auth.js            ← JWT + RBAC
└── client/
    ├── index.html             ← Login/Register page
    ├── css/style.css          ← Shared styles
    ├── js/utils.js            ← Shared JS utilities
    └── pages/
        ├── admin/
        │   └── dashboard.html
        ├── teacher/
        │   └── dashboard.html
        └── student/
            ├── dashboard.html
            ├── exam.html      ← Exam taking page
            └── result.html    ← Result + review page
```

---

## 🌐 API Reference

### Auth (public)
| Method | Endpoint               | Description           |
|--------|------------------------|-----------------------|
| POST   | /api/auth/register     | Register user         |
| POST   | /api/auth/login        | Login                 |
| GET    | /api/auth/me           | Get profile (JWT)     |
| PUT    | /api/auth/profile      | Update profile        |
| PUT    | /api/auth/change-password | Change password    |

### Admin (admin JWT)
| Method | Endpoint                          | Description            |
|--------|-----------------------------------|------------------------|
| GET    | /api/admin/dashboard              | Dashboard stats        |
| GET    | /api/admin/users                  | All users (filterable) |
| POST   | /api/admin/users/:id/approve      | Approve teacher        |
| POST   | /api/admin/users/:id/reject       | Reject teacher         |
| PATCH  | /api/admin/users/:id/toggle       | Enable/Disable user    |
| GET    | /api/admin/exams                  | All exams              |
| PATCH  | /api/admin/exams/:id/status       | Change exam status     |
| GET    | /api/admin/results                | All results            |
| GET    | /api/admin/activity               | Activity log           |

### Teacher (teacher JWT)
| Method | Endpoint                              | Description            |
|--------|---------------------------------------|------------------------|
| GET    | /api/teacher/exams                    | My exams               |
| POST   | /api/teacher/exams                    | Create exam            |
| POST   | /api/teacher/exams/:id/publish        | Toggle publish         |
| POST   | /api/teacher/questions                | Add question           |
| GET    | /api/teacher/exams/:examId/results    | View results           |
| POST   | /api/teacher/evaluations/grade        | Grade descriptive      |
| GET    | /api/teacher/exams/:examId/leaderboard | Leaderboard           |

### Student (student JWT)
| Method | Endpoint                              | Description            |
|--------|---------------------------------------|------------------------|
| GET    | /api/student/exams                    | Available exams        |
| GET    | /api/student/exams/:examId/questions  | Get questions (safe)   |
| POST   | /api/student/submit                   | Submit exam            |
| GET    | /api/student/results                  | My results             |
| GET    | /api/student/results/:id              | Detailed result        |

---

## ☁️ Deploy to Render + MongoDB Atlas

### MongoDB Atlas (free)
1. Go to https://cloud.mongodb.com
2. Create free cluster → Get connection string
3. Replace `MONGO_URI` in `.env`

### Render (free)
1. Push project to GitHub
2. Create new **Web Service** on Render
3. Set root directory: `server`
4. Build command: `npm install`
5. Start command: `npm start`
6. Add all `.env` variables in Render's Environment tab

---

## ✨ Features Summary

| Feature                        | Admin | Teacher | Student |
|--------------------------------|-------|---------|---------|
| Dashboard with stats           | ✅    | ✅      | ✅      |
| User management                | ✅    | —       | —       |
| Teacher approval flow          | ✅    | —       | —       |
| Create/manage exams            | ✅    | ✅      | —       |
| MCQ / T-F / Descriptive / Fill | —     | ✅      | —       |
| Publish/schedule exams         | ✅    | ✅      | —       |
| Take timed exams               | —     | —       | ✅      |
| Auto-submit on timeout         | —     | —       | ✅      |
| Tab-switch detection           | —     | —       | ✅      |
| Instant MCQ scoring            | ✅    | ✅      | ✅      |
| Manual descriptive grading     | —     | ✅      | —       |
| Leaderboard                    | —     | ✅      | —       |
| Negative marking               | —     | ✅      | —       |
| Randomize questions            | —     | ✅      | —       |
| Activity / audit log           | ✅    | —       | —       |
| Result with answer review      | ✅    | ✅      | ✅      |
| Performance charts             | —     | —       | ✅      |

---

*Built with Node.js, Express, MongoDB, and vanilla HTML/CSS/JS.*
