# HireFlow - Multi-Tenant AI-Powered HRM & Recruitment Platform

**HireFlow** is an end-to-end, multi-tenant Human Resource Management (HRM) and Applicant Tracking System (ATS) built on the **MERN Stack (MongoDB, Express.js, React, Node.js)**. Designed with enterprise separation of duties, it unifies recruitment pipelines, AI-assisted CV screening, employee lifecycle management, attendance & leave workflows, automated offer letters, and role-scoped security audit logs.

## Key Features

- **Enterprise RBAC & Multi-Tenancy:** Strict tenant isolation scoped by company across super_admin, hr, ecruiter, employee, and cand roles.
- **Dedicated Governance Portal (/admin):** Separate Super Admin sign-in and registration portal with exclusive access to Security & Activity Audit Logs.
- **AI Recruitment & Bulk CV Screening:** Upload single or bulk PDF/DOCX resumes to score candidate fit, extract skills, and manage hiring stages.
- **Workforce Operations:** Employee directory (EMP-1001+), department management, attendance check-in/out, leave approval workflows, automated PDF/email offer letters, and an AI HR Assistant.

## Tech Stack

- **Frontend:** React (Vite), React Router DOM, Custom Responsive CSS
- **Backend:** Node.js, Express.js, REST API
- **Database:** MongoDB, Mongoose ODM
- **Security & AI:** JWT Authentication, bcryptjs, Role Middleware, Google Gemini API / Heuristic CV Scorer

## Local Setup

1. Clone the repository: git clone https://github.com/hudahasann/hireflow.git`r
2. Configure server/.env from server/.env.example, then run 
pm install and 
pm run dev inside server/.`r
3. Run 
pm install and 
pm run dev inside client/.`r

### Portal Routes
- **Landing Page:** http://localhost:5173/`r
- **HR / Employee / Candidate Portal:** http://localhost:5173/login`r
- **Super Admin Governance Portal:** http://localhost:5173/admin`r
