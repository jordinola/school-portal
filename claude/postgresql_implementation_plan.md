# School Portal - PostgreSQL Implementation Plan

## Why PostgreSQL? Key Advantages

### Technical Benefits:
1. **Advanced Data Types**: JSONB, Arrays, Enums, UUID support
2. **Better Performance**: Superior query optimization, parallel queries
3. **ACID Compliance**: Rock-solid transaction support
4. **Extensibility**: Custom functions, operators, and data types
5. **Full-text Search**: Built-in advanced search capabilities
6. **JSON Support**: Native JSONB for flexible data structures
7. **Window Functions**: Advanced analytical queries
8. **Materialized Views**: Cached complex queries
9. **Row-Level Security**: Fine-grained access control
10. **No Licensing Costs**: Truly open-source (MIT license)

### PostgreSQL-Specific Features We'll Use:
- **ENUM Types**: Type-safe status fields
- **Arrays**: Store schedule days, tags
- **Triggers**: Auto-update timestamps, calculations
- **Stored Procedures**: Complex business logic
- **Views**: Simplified data access
- **Full-text Search**: Search across materials and announcements
- **Partitioning**: Performance for large tables (attendance, logs)

---

## Updated Technology Stack (PostgreSQL-Optimized)

### Backend Stack:
**Primary Choice**: Node.js + Express + PostgreSQL + Sequelize/TypeORM

**Libraries:**
```json
{
  "dependencies": {
    "express": "^4.18.2",
    "pg": "^8.11.3",              // PostgreSQL driver
    "sequelize": "^6.35.0",       // ORM (or use TypeORM)
    "sequelize-cli": "^6.6.2",
    "bcrypt": "^5.1.1",
    "jsonwebtoken": "^9.0.2",
    "dotenv": "^16.3.1",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "express-rate-limit": "^7.1.5",
    "express-validator": "^7.0.1",
    "multer": "^1.4.5-lts.1",
    "nodemailer": "^6.9.7",
    "socket.io": "^4.6.2",
    "ioredis": "^5.3.2",           // Redis client for caching
    "bull": "^4.11.5",             // Job queue
    "winston": "^3.11.0",          // Logging
    "morgan": "^1.10.0"
  }
}
```

**Alternative ORM - TypeORM** (TypeScript support):
```json
{
  "dependencies": {
    "typeorm": "^0.3.19",
    "reflect-metadata": "^0.1.13"
  }
}
```

### Frontend Stack:
**Choice**: React + Next.js 14 + TailwindCSS + TypeScript

```json
{
  "dependencies": {
    "next": "^14.0.4",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "typescript": "^5.3.3",
    "axios": "^1.6.2",
    "zustand": "^4.4.7",           // State management
    "react-hook-form": "^7.49.2",
    "zod": "^3.22.4",              // Validation
    "tailwindcss": "^3.4.0",
    "@headlessui/react": "^1.7.17",
    "recharts": "^2.10.3",         // Charts
    "date-fns": "^3.0.6",
    "socket.io-client": "^4.6.2"
  }
}
```

### Database & Infrastructure:
- **Database**: PostgreSQL 14+ (prefer 15 or 16)
- **Cache**: Redis 7+
- **Message Queue**: Bull (Redis-based)
- **File Storage**: AWS S3 + CloudFront (primary), support for Google Drive, Dropbox
- **Email**: AWS SES or SendGrid
- **Search**: PostgreSQL Full-Text Search (or Elasticsearch for advanced needs)

---

## Phase 1: PostgreSQL Database Setup (Week 1)

### 1.1 Installation & Configuration

#### Local Development (Docker):
```yaml
# docker-compose.yml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: school_portal
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: your_secure_password
      POSTGRES_INITDB_ARGS: "-E UTF8"
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./database/schema.sql:/docker-entrypoint-initdb.d/01-schema.sql
      - ./database/seed.sql:/docker-entrypoint-initdb.d/02-seed.sql
    command: >
      postgres
      -c shared_preload_libraries=pg_stat_statements
      -c max_connections=200
      -c shared_buffers=256MB
      -c effective_cache_size=1GB
      -c work_mem=16MB
      -c maintenance_work_mem=64MB

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  pgadmin:
    image: dpage/pgadmin4:latest
    environment:
      PGADMIN_DEFAULT_EMAIL: admin@school.com
      PGADMIN_DEFAULT_PASSWORD: admin
    ports:
      - "5050:80"
    depends_on:
      - postgres

volumes:
  postgres_data:
  redis_data:
```

#### Production Configuration:
```bash
# postgresql.conf optimizations
max_connections = 200
shared_buffers = 2GB                    # 25% of RAM
effective_cache_size = 6GB              # 75% of RAM
maintenance_work_mem = 512MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1                  # SSD optimization
effective_io_concurrency = 200          # SSD
min_wal_size = 1GB
max_wal_size = 4GB
max_worker_processes = 4
max_parallel_workers_per_gather = 2
max_parallel_workers = 4
```

### 1.2 Database Migration Strategy

#### Using Sequelize Migrations:
```javascript
// migrations/20240101000000-create-users.js
'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Create ENUM types first
    await queryInterface.sequelize.query(`
      CREATE TYPE user_status AS ENUM ('Active', 'Inactive', 'Suspended');
      CREATE TYPE gender_type AS ENUM ('Male', 'Female', 'Other');
    `);

    // Create table
    await queryInterface.createTable('users', {
      user_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      username: {
        type: Sequelize.STRING(50),
        unique: true,
        allowNull: false
      },
      email: {
        type: Sequelize.STRING(100),
        unique: true,
        allowNull: false
      },
      password_hash: {
        type: Sequelize.STRING(255),
        allowNull: false
      },
      first_name: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      last_name: {
        type: Sequelize.STRING(50),
        allowNull: false
      },
      phone_number: Sequelize.STRING(20),
      date_of_birth: Sequelize.DATEONLY,
      gender: {
        type: 'gender_type',
        allowNull: true
      },
      address: Sequelize.TEXT,
      city: Sequelize.STRING(50),
      state: Sequelize.STRING(50),
      postal_code: Sequelize.STRING(10),
      country: Sequelize.STRING(50),
      profile_picture_url: Sequelize.STRING(255),
      status: {
        type: 'user_status',
        defaultValue: 'Active'
      },
      created_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });

    // Create indexes
    await queryInterface.addIndex('users', ['username']);
    await queryInterface.addIndex('users', ['email']);
    await queryInterface.addIndex('users', ['status']);

    // Create trigger for updated_at
    await queryInterface.sequelize.query(`
      CREATE TRIGGER update_users_updated_at
        BEFORE UPDATE ON users
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('users');
    await queryInterface.sequelize.query(`
      DROP TYPE IF EXISTS user_status;
      DROP TYPE IF EXISTS gender_type;
    `);
  }
};
```

### 1.3 Sequelize Models (PostgreSQL-optimized)

```javascript
// models/User.js
const { Model, DataTypes } = require('sequelize');

class User extends Model {
  static init(sequelize) {
    return super.init({
      user_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      username: {
        type: DataTypes.STRING(50),
        unique: true,
        allowNull: false,
        validate: {
          len: [3, 50],
          isAlphanumeric: true
        }
      },
      email: {
        type: DataTypes.STRING(100),
        unique: true,
        allowNull: false,
        validate: {
          isEmail: true
        }
      },
      password_hash: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      first_name: {
        type: DataTypes.STRING(50),
        allowNull: false
      },
      last_name: {
        type: DataTypes.STRING(50),
        allowNull: false
      },
      phone_number: DataTypes.STRING(20),
      date_of_birth: DataTypes.DATEONLY,
      gender: {
        type: DataTypes.ENUM('Male', 'Female', 'Other'),
        allowNull: true
      },
      address: DataTypes.TEXT,
      city: DataTypes.STRING(50),
      state: DataTypes.STRING(50),
      postal_code: DataTypes.STRING(10),
      country: DataTypes.STRING(50),
      profile_picture_url: DataTypes.STRING(255),
      status: {
        type: DataTypes.ENUM('Active', 'Inactive', 'Suspended'),
        defaultValue: 'Active'
      }
    }, {
      sequelize,
      tableName: 'users',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      indexes: [
        { fields: ['username'] },
        { fields: ['email'] },
        { fields: ['status'] }
      ]
    });
  }

  static associate(models) {
    User.hasOne(models.Student, { foreignKey: 'user_id' });
    User.hasOne(models.Teacher, { foreignKey: 'user_id' });
    User.hasOne(models.Parent, { foreignKey: 'user_id' });
    User.belongsToMany(models.Role, { 
      through: models.UserRole, 
      foreignKey: 'user_id' 
    });
  }

  // Instance method
  get fullName() {
    return `${this.first_name} ${this.last_name}`;
  }

  // Class method
  static async findByUsername(username) {
    return await this.findOne({ 
      where: { username },
      include: ['roles']
    });
  }
}

module.exports = User;
```

---

## Phase 2: Backend API Development (PostgreSQL-specific features)

### 2.1 Database Connection Configuration

```javascript
// config/database.js
require('dotenv').config();

module.exports = {
  development: {
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'school_portal',
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    dialect: 'postgres',
    dialectOptions: {
      ssl: false,
      connectTimeout: 60000
    },
    pool: {
      max: 5,
      min: 0,
      acquire: 60000,
      idle: 10000
    },
    logging: console.log,
    define: {
      timestamps: true,
      underscored: true,
      freezeTableName: true
    }
  },
  production: {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432,
    dialect: 'postgres',
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    },
    pool: {
      max: 20,
      min: 5,
      acquire: 60000,
      idle: 10000
    },
    logging: false
  }
};
```

### 2.2 Advanced PostgreSQL Features Usage

#### Using JSONB for Flexible Data:
```javascript
// models/UserPreferences.js
class UserPreferences extends Model {
  static init(sequelize) {
    return super.init({
      user_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        references: { model: 'users', key: 'user_id' }
      },
      preferences: {
        type: DataTypes.JSONB,  // PostgreSQL JSONB type
        defaultValue: {}
      },
      notification_settings: {
        type: DataTypes.JSONB,
        defaultValue: {
          email: true,
          sms: false,
          push: true
        }
      }
    }, {
      sequelize,
      tableName: 'user_preferences'
    });
  }
}

// Query JSONB data
const preferences = await UserPreferences.findOne({
  where: {
    'preferences.theme': 'dark'  // JSONB query
  }
});

// Update JSONB field
await UserPreferences.update(
  { 
    preferences: sequelize.fn(
      'jsonb_set',
      sequelize.col('preferences'),
      '{theme}',
      '"light"'
    )
  },
  { where: { user_id: 1 } }
);
```

#### Using Arrays:
```javascript
// Store schedule days as array
class Class extends Model {
  static init(sequelize) {
    return super.init({
      // ... other fields
      schedule_days: {
        type: DataTypes.ARRAY(DataTypes.STRING),  // PostgreSQL array
        defaultValue: []
      },
      tags: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        defaultValue: []
      }
    }, { sequelize, tableName: 'classes' });
  }
}

// Query arrays
const classes = await Class.findAll({
  where: {
    schedule_days: {
      [Op.contains]: ['Monday', 'Wednesday']  // Array contains
    }
  }
});
```

#### Full-Text Search Implementation:
```javascript
// Add full-text search to materials
// Migration
await queryInterface.sequelize.query(`
  ALTER TABLE course_materials 
  ADD COLUMN search_vector tsvector;
  
  CREATE INDEX idx_materials_search 
  ON course_materials 
  USING GIN (search_vector);
  
  CREATE TRIGGER materials_search_update
  BEFORE INSERT OR UPDATE ON course_materials
  FOR EACH ROW EXECUTE FUNCTION
  tsvector_update_trigger(
    search_vector, 'pg_catalog.english', 
    title, description
  );
`);

// Service for searching
class MaterialService {
  async searchMaterials(query) {
    return await sequelize.query(`
      SELECT 
        material_id,
        title,
        description,
        ts_rank(search_vector, plainto_tsquery('english', :query)) as rank
      FROM course_materials
      WHERE search_vector @@ plainto_tsquery('english', :query)
      ORDER BY rank DESC
      LIMIT 20
    `, {
      replacements: { query },
      type: QueryTypes.SELECT
    });
  }
}
```

### 2.3 Using Stored Procedures from Node.js

```javascript
// services/gradeService.js
class GradeService {
  async calculateFinalGrade(enrollmentId) {
    const result = await sequelize.query(
      'SELECT * FROM calculate_final_grade(:enrollmentId)',
      {
        replacements: { enrollmentId },
        type: QueryTypes.SELECT
      }
    );
    
    return result[0];
  }

  async getAttendancePercentage(studentId, classId = null) {
    const result = await sequelize.query(
      'SELECT calculate_attendance_percentage(:studentId, :classId)',
      {
        replacements: { studentId, classId },
        type: QueryTypes.SELECT
      }
    );
    
    return result[0].calculate_attendance_percentage;
  }
}
```

### 2.4 Transaction Handling (PostgreSQL Isolation Levels)

```javascript
// controllers/enrollmentController.js
const { transaction } = require('sequelize');

exports.enrollStudent = async (req, res) => {
  const t = await sequelize.transaction({
    isolationLevel: transaction.ISOLATION_LEVELS.READ_COMMITTED
  });

  try {
    const { student_id, class_id } = req.body;

    // Check class capacity
    const classInfo = await Class.findByPk(class_id, {
      lock: t.LOCK.UPDATE,  // Row-level lock
      transaction: t
    });

    if (classInfo.current_enrollment >= classInfo.max_capacity) {
      throw new Error('Class is full');
    }

    // Create enrollment
    const enrollment = await Enrollment.create({
      student_id,
      class_id,
      enrollment_date: new Date(),
      status: 'Enrolled'
    }, { transaction: t });

    // Update class enrollment count
    await classInfo.increment('current_enrollment', { transaction: t });

    await t.commit();
    res.json({ success: true, enrollment });

  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};
```

---

## Phase 3: Advanced PostgreSQL Optimizations

### 3.1 Partitioning for Large Tables

```sql
-- Partition attendance table by date (for millions of records)
CREATE TABLE attendance_partitioned (
    attendance_id SERIAL,
    enrollment_id INTEGER NOT NULL,
    class_id INTEGER NOT NULL,
    attendance_date DATE NOT NULL,
    status attendance_status NOT NULL,
    check_in_time TIME,
    notes TEXT,
    marked_by INTEGER,
    marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (attendance_id, attendance_date)
) PARTITION BY RANGE (attendance_date);

-- Create partitions by year
CREATE TABLE attendance_2024 PARTITION OF attendance_partitioned
    FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');

CREATE TABLE attendance_2025 PARTITION OF attendance_partitioned
    FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');

-- Partitions are automatically selected based on date
```

### 3.2 Materialized Views for Complex Reports

```sql
-- Create materialized view for student performance
CREATE MATERIALIZED VIEW student_performance_summary AS
SELECT 
    s.student_id,
    CONCAT(u.first_name, ' ', u.last_name) AS student_name,
    s.current_grade_level,
    COUNT(DISTINCT e.class_id) AS total_classes,
    ROUND(AVG(e.final_percentage), 2) AS average_percentage,
    SUM(CASE WHEN e.final_grade = 'A' THEN 1 ELSE 0 END) AS a_grades,
    SUM(CASE WHEN e.final_grade = 'B' THEN 1 ELSE 0 END) AS b_grades,
    SUM(CASE WHEN e.final_grade = 'C' THEN 1 ELSE 0 END) AS c_grades
FROM students s
JOIN users u ON s.user_id = u.user_id
JOIN enrollments e ON s.student_id = e.student_id
WHERE e.status = 'Completed'
GROUP BY s.student_id, u.first_name, u.last_name, s.current_grade_level;

-- Create index on materialized view
CREATE INDEX idx_student_perf_grade_level 
ON student_performance_summary(current_grade_level);

-- Refresh materialized view (can be scheduled)
REFRESH MATERIALIZED VIEW CONCURRENTLY student_performance_summary;
```

Usage from Node.js:
```javascript
// Get from materialized view (very fast)
const performance = await sequelize.query(
  'SELECT * FROM student_performance_summary WHERE current_grade_level = :grade',
  { 
    replacements: { grade: '10' },
    type: QueryTypes.SELECT 
  }
);

// Refresh view (can run as background job)
await sequelize.query('REFRESH MATERIALIZED VIEW CONCURRENTLY student_performance_summary');
```

### 3.3 Indexing Strategy

```sql
-- Composite indexes for common queries
CREATE INDEX idx_enrollments_student_status 
ON enrollments(student_id, status);

CREATE INDEX idx_grades_enrollment_assignment 
ON grades(enrollment_id, assignment_id);

CREATE INDEX idx_attendance_student_date 
ON attendance(enrollment_id, attendance_date DESC);

-- Partial indexes (only index what you need)
CREATE INDEX idx_active_students 
ON students(student_id) 
WHERE status = 'Active';

CREATE INDEX idx_published_announcements 
ON announcements(announcement_id, created_at DESC) 
WHERE is_published = TRUE;

-- GIN index for full-text search
CREATE INDEX idx_materials_fulltext 
ON course_materials 
USING GIN(to_tsvector('english', title || ' ' || COALESCE(description, '')));

-- Expression indexes
CREATE INDEX idx_user_full_name 
ON users(LOWER(first_name || ' ' || last_name));
```

### 3.4 Query Optimization Examples

```javascript
// Efficient pagination with cursor-based approach
class StudentController {
  async getStudents(req, res) {
    const { cursor, limit = 20 } = req.query;
    
    const where = cursor ? {
      student_id: { [Op.gt]: cursor }
    } : {};
    
    const students = await Student.findAll({
      where,
      limit: parseInt(limit) + 1,
      order: [['student_id', 'ASC']],
      include: [{
        model: User,
        attributes: ['first_name', 'last_name', 'email']
      }]
    });
    
    const hasMore = students.length > limit;
    const data = hasMore ? students.slice(0, -1) : students;
    const nextCursor = hasMore ? data[data.length - 1].student_id : null;
    
    res.json({ data, nextCursor, hasMore });
  }
}

// Use raw queries for complex aggregations
class AnalyticsService {
  async getGradeDistribution(classId) {
    return await sequelize.query(`
      SELECT 
        assignment_type,
        COUNT(*) as total_assignments,
        ROUND(AVG(points_earned / total_points * 100), 2) as avg_percentage,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY points_earned / total_points) as median
      FROM grades g
      JOIN assignments a ON g.assignment_id = a.assignment_id
      WHERE a.class_id = :classId
      GROUP BY assignment_type
    `, {
      replacements: { classId },
      type: QueryTypes.SELECT
    });
  }
}
```

---

## Phase 4: Deployment with PostgreSQL

### 4.1 Hosting Options

#### Option A: AWS RDS PostgreSQL
```yaml
# Recommended Configuration
Instance Type: db.t3.medium (production)
Storage: 100GB SSD (autoscaling enabled)
Multi-AZ: Yes (for production)
Backup: 7-day retention
Monitoring: Enhanced monitoring enabled
Parameter Group: Custom (see optimizations above)
```

**Pros:**
- Managed service
- Automated backups
- Easy scaling
- Read replicas available

**Estimated Cost**: $100-300/month

#### Option B: DigitalOcean Managed PostgreSQL
```yaml
Plan: 4GB RAM, 2 vCPUs, 80GB SSD
Connection pooling: Enabled (PgBouncer)
Standby nodes: 1 (for HA)
Backups: Daily
```

**Pros:**
- Simple pricing
- Good performance
- Easy setup

**Estimated Cost**: $60-120/month

#### Option C: Self-hosted on VPS
```yaml
Server: 8GB RAM, 4 vCPUs
PostgreSQL 16
Monitoring: Prometheus + Grafana
Backup: pg_dump + S3
```

**Pros:**
- Full control
- Lower cost for skilled teams

**Estimated Cost**: $40-80/month

### 4.2 Backup Strategy

```bash
#!/bin/bash
# backup.sh - Daily PostgreSQL backup script

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/postgresql"
DB_NAME="school_portal"

# Full database dump
pg_dump -U postgres -F c -b -v -f "$BACKUP_DIR/full_backup_$DATE.dump" $DB_NAME

# Schema-only backup
pg_dump -U postgres -s -f "$BACKUP_DIR/schema_$DATE.sql" $DB_NAME

# Compress
gzip "$BACKUP_DIR/schema_$DATE.sql"

# Upload to S3
aws s3 cp "$BACKUP_DIR/full_backup_$DATE.dump" \
  s3://school-portal-backups/postgresql/

# Clean old backups (keep 30 days)
find $BACKUP_DIR -name "*.dump" -mtime +30 -delete

# Point-in-time recovery with WAL archiving
# In postgresql.conf:
# wal_level = replica
# archive_mode = on
# archive_command = 'aws s3 cp %p s3://school-portal-wal/%f'
```

### 4.3 Monitoring Setup

```javascript
// monitoring/pgMonitor.js
const { Pool } = require('pg');
const { createLogger } = require('winston');

class PostgreSQLMonitor {
  constructor(pool) {
    this.pool = pool;
    this.logger = createLogger(/* ... */);
  }

  async checkHealth() {
    try {
      // Check connection
      const client = await this.pool.connect();
      
      // Check database size
      const sizeQuery = await client.query(`
        SELECT pg_size_pretty(pg_database_size('school_portal')) as size
      `);
      
      // Check active connections
      const connQuery = await client.query(`
        SELECT count(*) as active_connections
        FROM pg_stat_activity
        WHERE state = 'active'
      `);
      
      // Check long-running queries
      const longQueries = await client.query(`
        SELECT pid, now() - query_start as duration, query
        FROM pg_stat_activity
        WHERE state = 'active' 
        AND now() - query_start > interval '5 seconds'
      `);
      
      // Check cache hit ratio
      const cacheHit = await client.query(`
        SELECT 
          sum(blks_hit)*100/sum(blks_hit+blks_read) as cache_hit_ratio
        FROM pg_stat_database
        WHERE datname = 'school_portal'
      `);
      
      client.release();
      
      return {
        healthy: true,
        metrics: {
          dbSize: sizeQuery.rows[0].size,
          activeConnections: connQuery.rows[0].active_connections,
          longQueries: longQueries.rows.length,
          cacheHitRatio: parseFloat(cacheHit.rows[0].cache_hit_ratio).toFixed(2)
        }
      };
    } catch (error) {
      this.logger.error('Health check failed', error);
      return { healthy: false, error: error.message };
    }
  }

  async analyzeSlowQueries() {
    const client = await this.pool.connect();
    
    // Requires pg_stat_statements extension
    const slowQueries = await client.query(`
      SELECT 
        query,
        calls,
        total_time,
        mean_time,
        max_time
      FROM pg_stat_statements
      ORDER BY mean_time DESC
      LIMIT 10
    `);
    
    client.release();
    return slowQueries.rows;
  }
}

module.exports = PostgreSQLMonitor;
```

---

## Phase 5: Testing with PostgreSQL

### 5.1 Test Database Setup

```javascript
// config/test.js
module.exports = {
  test: {
    username: 'postgres',
    password: 'password',
    database: 'school_portal_test',
    host: 'localhost',
    dialect: 'postgres',
    logging: false
  }
};

// test/setup.js
const { sequelize } = require('../models');

before(async () => {
  await sequelize.sync({ force: true });  // Recreate all tables
  await seedTestData();
});

after(async () => {
  await sequelize.close();
});

async function seedTestData() {
  // Create test users, roles, etc.
  await sequelize.query(`
    INSERT INTO roles (role_name) VALUES
      ('Administrator'),
      ('Teacher'),
      ('Student');
  `);
}
```

### 5.2 Integration Tests

```javascript
// test/integration/enrollment.test.js
const { expect } = require('chai');
const request = require('supertest');
const app = require('../../server');
const { Student, Class } = require('../../models');

describe('Enrollment API', () => {
  let authToken;
  let testStudent;
  let testClass;

  beforeEach(async () => {
    // Setup test data
    testStudent = await Student.create({
      user_id: 1,
      student_number: 'S2024001',
      enrollment_date: new Date()
    });

    testClass = await Class.create({
      course_id: 1,
      term_id: 1,
      teacher_id: 1,
      class_name: 'Algebra I - Section A',
      max_capacity: 30
    });

    // Get auth token
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    authToken = loginRes.body.token;
  });

  it('should enroll student in class', async () => {
    const res = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        student_id: testStudent.student_id,
        class_id: testClass.class_id
      });

    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('enrollment_id');

    // Verify class enrollment count updated
    const updatedClass = await Class.findByPk(testClass.class_id);
    expect(updatedClass.current_enrollment).to.equal(1);
  });

  it('should not enroll when class is full', async () => {
    // Fill the class
    await testClass.update({ 
      current_enrollment: 30,
      max_capacity: 30 
    });

    const res = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        student_id: testStudent.student_id,
        class_id: testClass.class_id
      });

    expect(res.status).to.equal(400);
    expect(res.body.error).to.include('full');
  });
});
```

---

## Updated Timeline & Budget (PostgreSQL)

### Timeline: 24-26 Weeks

**Phases:**
- Weeks 1-2: PostgreSQL setup, schema, migrations ✓
- Weeks 3-4: Authentication & user management
- Weeks 5-6: Academic structure
- Weeks 7-8: Enrollment & students
- Weeks 9-11: Assignments & grading (using PG functions)
- Week 12: Attendance (with partitioning)
- Weeks 13-14: Materials & cloud storage
- Weeks 15-16: Communication (with full-text search)
- Weeks 17-18: Dashboards (using materialized views)
- Weeks 19-20: Advanced features
- Week 21: Real-time features
- Weeks 22-23: Testing
- Week 24: Deployment & optimization
- Week 25: Documentation
- Week 26: Launch

### Budget Estimate

**Development**: $30,000 - $150,000 (same as MySQL)

**Monthly Infrastructure** (PostgreSQL):
- RDS PostgreSQL: $100-300/month
- Redis: $30-100/month
- S3 Storage: $20-50/month
- EC2/App Server: $50-200/month
- Total: ~$200-650/month

**Advantages over MySQL costs**:
- No licensing concerns
- Better performance = potentially smaller instance
- Built-in features = less third-party services

---

## Migration from MySQL (if needed)

If you already have MySQL schema:

```bash
# Using pgloader (best tool)
pgloader mysql://user:pass@localhost/school_portal \
          postgresql://user:pass@localhost/school_portal

# Manual conversion
# 1. Convert ENUM to PostgreSQL types
# 2. Change AUTO_INCREMENT to SERIAL
# 3. Update date/time functions
# 4. Test all queries
```

---

## PostgreSQL Best Practices Summary

1. **Use ENUM types** for fixed value sets
2. **Use JSONB** for flexible/dynamic data
3. **Create proper indexes** - especially GIN for full-text
4. **Use transactions** with appropriate isolation levels
5. **Partition large tables** (attendance, logs)
6. **Use materialized views** for complex reports
7. **Enable connection pooling** (PgBouncer)
8. **Monitor query performance** (pg_stat_statements)
9. **Regular VACUUM and ANALYZE**
10. **Plan for backups** - WAL archiving + snapshots

---

## Key PostgreSQL Commands

```sql
-- Performance analysis
EXPLAIN ANALYZE SELECT ...;

-- Index usage
SELECT * FROM pg_stat_user_indexes;

-- Table sizes
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename))
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Active queries
SELECT pid, query, state, query_start
FROM pg_stat_activity
WHERE state = 'active';

-- Kill long-running query
SELECT pg_terminate_backend(pid);

-- Database maintenance
VACUUM ANALYZE;
REINDEX DATABASE school_portal;
```

This PostgreSQL implementation plan gives you all the advantages of a modern, powerful database system perfectly suited for a school portal application!
