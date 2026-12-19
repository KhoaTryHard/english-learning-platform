# Database ERD

```mermaid
flowchart LR
 APP_USER -->|0 or 1 profile| LEARNER_PROFILE
 APP_USER -->|0 or 1 setup| LEARNING_SETUP
 SPRING_SESSION -->|0 to many attributes| SPRING_SESSION_ATTRIBUTES
 COURSE -->|0 to many levels| LEVEL
 COURSE -->|0 to many modules| COURSE_MODULE
 COURSE_MODULE -->|0 to many lessons| LESSON
 LESSON -->|0 to many words| VOCABULARY
 LESSON -->|0 to many resources| LEARNING_CONTENT
 VOCABULARY -->|0 to many saved references| USER_VOCABULARY
```

USER_VOCABULARY.user_id is external to Content, not an FK to User DB. LEARNING_SETUP.current_course_id/current_level_id are external to User. REVOKED_TOKEN has no cross-service relationship.
