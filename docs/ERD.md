# ERD — Student Database & Referral Tracking

```mermaid
erDiagram
  USER ||--o{ REGISTRATION : creates
  USER ||--o{ REGISTRATION_STATUS_HISTORY : changes
  USER ||--o{ ACTIVITY_LOG : performs
  STUDENT ||--o{ GUARDIAN : has
  STUDENT ||--o{ REGISTRATION : registers
  ACADEMIC_YEAR ||--o{ REGISTRATION : contains
  REFERRER o|--o{ REGISTRATION : recommends
  REGISTRATION ||--o{ REGISTRATION_STATUS_HISTORY : tracks

  USER {
    string id PK
    string email UK
    string passwordHash
    enum role
  }
  STUDENT {
    string id PK
    string studentNumber UK
    string nik UK
    string fullName
  }
  GUARDIAN {
    string id PK
    string studentId FK
    string relation
  }
  ACADEMIC_YEAR {
    string id PK
    string name UK
    boolean isActive
  }
  REFERRER {
    string id PK
    string name
    enum category
  }
  REGISTRATION {
    string id PK
    string studentId FK
    string academicYearId FK
    string referrerId FK
    enum source
    enum status
  }
```

## Aturan relasi penting

- `Registration` unik pada pasangan `studentId + academicYearId`.
- Identitas peserta didik tidak diduplikasi antar tahun ajaran.
- Perekomendasi bersifat opsional: pendaftaran mandiri tidak memiliki `referrerId`.
- Perubahan status dicatat pada `RegistrationStatusHistory`.
