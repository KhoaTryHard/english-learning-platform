# Database ERD · v0.3

User and Content own separate databases. Dashed arrows denote external references.

```mermaid
flowchart LR
 APP_USER -->|0 or 1 profile| LEARNER_PROFILE
 APP_USER -->|0 or 1 setup| LEARNING_SETUP
 SPRING_SESSION -->|0 to many attributes| SPRING_SESSION_ATTRIBUTES
 LEARNING_SETUP -->|0 to many registrations| COURSE_ENROLLMENT
 COURSE_ENROLLMENT -.->|external course_id| COURSE
 LEARNING_SETUP -.->|external current_course_id| COURSE
 COURSE -->|0 to many modules| COURSE_MODULE
 COURSE_MODULE -->|0 to many lessons| LESSON
 LESSON -->|0 to many words| VOCABULARY
 LESSON -->|0 to many resources| LEARNING_CONTENT
 VOCABULARY -->|0 to many saved references| USER_VOCABULARY
```

USER_VOCABULARY.user_id is external to Content, not an FK to User DB. User keeps the preferred course in LEARNING_SETUP and all registrations in COURSE_ENROLLMENT. The pair (user_id, course_id) is unique. Course IDs reference Content across service boundaries. REVOKED_TOKEN has no cross-service relationship.

## Assessment and Progress

The diagram below shows the result flow. Dotted edges cross service boundaries.

```mermaid
flowchart LR
 subgraph Assessment
   ASSESSMENT --> QUESTION
   ASSESSMENT --> SUBMISSION
   SUBMISSION --> RESULT
   SUBMISSION --> OUTBOX_EVENT
 end
 OUTBOX_EVENT -.->|assessment.completed.v2| PROCESSED_EVENT
 subgraph Progress
   PROCESSED_EVENT --> LEARNING_HISTORY
   LEARNING_HISTORY -->|first exercise completion| LESSON_COMPLETION
   LESSON_COMPLETION --> COURSE_PROGRESS
 end
```

History records every result against its original course. Retaking an exercise adds a history entry and preserves the first completion. The consumer can still read archived v1 events.
