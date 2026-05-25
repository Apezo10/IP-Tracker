services:
  - type: web
    name: ip-tracker-auth
    env: node
    plan: starter
    buildCommand: npm install && npm run build -w @ip-tracker/auth-server
    startCommand: npm run start -w @ip-tracker/auth-server
    envVars:
      - key: NODE_ENV
        value: production
      - key: DATABASE_URL
        fromDatabase:
          name: ip-tracker-auth-db
          property: connectionString
      - key: ADMIN_EMAIL
        sync: false
      - key: SESSION_SECRET
        generateValue: true
      - key: RESEND_API_KEY
        sync: false
      - key: PASSWORD_RESET_FROM
        sync: false
      - key: PUBLIC_AUTH_BASE_URL
        sync: false
databases:
  - name: ip-tracker-auth-db
    plan: starter
