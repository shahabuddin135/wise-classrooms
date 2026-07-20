# Wise Portals — Full-Stack Product Requirements Prompt

## Build Instruction

Act as a senior full-stack engineer, product designer, database architect, and application-security engineer.

Build a complete, production-ready web application named **Wise Portals**.

Do not create a prototype, static mockup, or partially connected UI. Implement the application end to end, including authentication, authorization, database schema, Row Level Security policies, file storage, responsive UI, server-side validation, portal sharing, assignment submissions, XP, badges, leaderboard logic, admin tools, loading states, error states, empty states, and setup documentation.

Make sensible product decisions without asking unnecessary questions. Prefer a small, maintainable implementation over unnecessary complexity.

---

## 1. Product Summary

**Wise Portals** is a simple classroom portal platform.

Teachers, instructors, class representatives, or organizations can create separate portals for different classes. Each portal provides one clear, mobile-friendly dashboard containing:

- announcements
- assignments
- useful links
- downloadable resources
- images and videos
- student progress
- badges
- leaderboard

A portal may be shared with viewers through a link. Viewers can read public portal content without creating an account when sharing permissions allow it.

Students must sign up and join the portal before they can submit assignments, earn XP, unlock badges, or appear on the leaderboard.

The global product branding should remain visually small and quiet. The individual **portal name must be the most prominent title on the page**.

Example:

- Small brand: Wise Portals
- Large title: AI Summer Camp — Batch 4

---

## 2. Recommended Technology Stack

Use:

- latest stable Next.js with App Router
- TypeScript with strict mode
- React Server Components where appropriate
- Tailwind CSS
- accessible reusable UI components, preferably shadcn/ui or equivalent
- Supabase Postgres
- Supabase Auth
- Supabase Storage
- Supabase Row Level Security
- Zod for validation
- React Hook Form for complex client-side forms
- server actions or secure route handlers for mutations
- Vercel-compatible deployment

Do not add a separate backend unless a real requirement cannot be handled safely through Next.js and Supabase.

Never expose the Supabase service-role key to the browser.

---

## 3. Product Principles

The application will be used in chaotic classrooms containing children with different levels of technical ability.

The interface must therefore be:

- extremely easy to understand
- fast to scan
- usable with one hand on a phone
- forgiving of mistakes
- visually engaging without becoming noisy
- friendly but not childish
- consistent across all portal sections
- accessible to first-time users
- usable on slow internet connections

Use plain language such as:

- “Submit assignment”
- “Open resource”
- “Join class”
- “Needs changes”
- “You earned 40 XP”

Avoid technical or administrative jargon in the student interface.

Do not use manipulative dark patterns. Gamification should feel rewarding and highly engaging, but should not shame students, punish missed days, or encourage unhealthy usage.

---

## 4. User Roles and Permissions

Every portal must have isolated membership and permissions.

### 4.1 Viewer

A viewer may:

- open a public or unlisted portal link
- read visible announcements
- view published assignments
- open public links and resources
- view public media
- see a leaderboard only when the portal owner enables public leaderboard visibility

A viewer may not:

- submit assignments
- earn XP
- access private files
- see unpublished content
- edit anything

No account is required for permitted viewer access.

### 4.2 Student

A student is an authenticated portal member.

A student may:

- view all published content available to members
- submit an assignment
- resubmit when allowed
- view submission status
- read teacher feedback
- earn XP
- unlock badges
- view personal level and progress
- appear on the leaderboard according to portal privacy settings
- leave a portal unless restricted by the owner

A student may never award XP to themselves or change submission-review states.

### 4.3 Admin

An admin may:

- edit the portal title, description, icon, cover, and accent
- publish, edit, pin, archive, and remove announcements
- create and manage assignments
- add and manage links, files, images, and videos
- organize and reorder portal sections
- review submissions
- provide feedback
- approve work
- award configured assignment XP
- manage students
- invite members
- view portal activity logs

An admin may not:

- delete the portal
- transfer ownership
- remove the owner
- promote another user to owner
- change owner-only security settings unless explicitly granted

### 4.4 Owner

Every portal must have exactly one owner.

The owner has all admin permissions and may also:

- promote or remove admins
- transfer portal ownership
- configure portal visibility
- configure joining permissions
- change leaderboard privacy
- delete or restore the portal
- permanently purge a previously deleted portal
- export portal data

Portal deletion must require explicit confirmation. Prefer soft deletion first, followed by permanent deletion only through a second owner-only action.

---

## 5. Portal Creation and Membership

An authenticated user can create one or more portals.

Portal creation fields:

- portal name
- short description
- unique URL slug
- portal icon or emoji
- optional cover image
- accent theme
- visibility
- joining method

Portal visibility options:

1. **Public**
   - Anyone with the URL can view published content.
   - Joining may still require an account.

2. **Unlisted**
   - Not discoverable or indexed.
   - Anyone with the exact link may view published content.

3. **Private**
   - Only authenticated invited members may open the portal.

Joining options:

- open join
- join using class code
- invitation only
- joining disabled

Generate a short, readable class code that owners and admins can regenerate.

Protect joining endpoints against brute-force attempts and excessive requests.

A user may have a different role in each portal.

---

## 6. Core Portal Experience

The main portal experience must be a **single responsive dashboard page**.

Suggested route:

`/p/[portalSlug]`

Authentication, portal creation, account settings, and owner-only administration may use separate protected routes or dialogs, but the everyday classroom experience should remain on one page.

### 6.1 Portal Header

Display:

- small Wise Portals branding
- large portal name
- portal icon
- short portal description
- membership state
- Join button when relevant
- Share button
- student XP and level when signed in
- Manage or Edit Mode button for admins and owners

The portal name must visually dominate the header.

### 6.2 Page Navigation

Provide a simple sticky section navigator using icons and labels:

- Home
- Announcements
- Assignments
- Resources
- Media
- Leaderboard

On mobile, use a compact horizontal scroller or bottom navigation without hiding important page content.

Selecting a section should smoothly move to that section or filter the one-page view.

### 6.3 Announcement Section

Announcements support:

- title
- body
- author
- publish date
- optional scheduled publish time
- pinned state
- importance level: normal, important, urgent
- optional attachment or related link
- draft or published status
- archive state

Display urgent announcements clearly but avoid alarming visual design.

Show newest announcements first, with pinned announcements above them.

### 6.4 Assignment Section

Each assignment supports:

- title
- short summary
- full instructions
- due date and time
- optional points
- XP reward
- optional badge reward
- attachment files
- supporting links
- submission type
- late-submission policy
- resubmission policy
- draft, published, closed, or archived status

Submission types:

- text response
- URL
- file upload
- multiple files
- combined text, URL, and files

Student assignment cards must clearly show:

- Not started
- Submitted
- Under review
- Approved
- Needs changes
- Late
- Closed

Use color, icon, and text together. Never communicate status through color alone.

### 6.5 Resource Section

Admins can add:

- external links
- documents
- PDFs
- presentations
- code repositories
- downloadable files
- tools
- reference websites

Each resource supports:

- title
- description
- resource type
- URL or stored file
- icon or thumbnail
- category
- published state
- optional “featured” state
- sort order

Resources must open safely. External links should clearly indicate that they leave the portal.

### 6.6 Media Section

Support:

- uploaded images
- uploaded video files when storage limits allow
- embedded YouTube or other approved video URLs
- media title
- caption
- thumbnail
- category
- publish state
- sort order

Validate embed URLs against an allowlist. Do not render arbitrary iframe HTML supplied by users.

Use a responsive gallery and accessible media viewer.

### 6.7 Leaderboard Section

Support:

- weekly leaderboard
- all-time leaderboard
- top three highlight
- current student’s position
- XP total
- level
- earned badge count

Owner-configurable privacy options:

- visible to everyone
- visible only to portal members
- hidden
- display full names
- display first name and last initial
- display chosen nickname

Do not display student email addresses.

---

## 7. Assignment Submission and Review

Students must be signed in and joined to the portal before submitting.

Submission flow:

1. Student opens an assignment.
2. The interface explains exactly what must be submitted.
3. Student adds the required response.
4. Client validates obvious errors.
5. Server validates all fields again.
6. Files upload to a private storage location.
7. Submission is created with a trusted server timestamp.
8. Student sees a clear success state and status.
9. Admin reviews the submission.
10. Admin approves it or requests changes.
11. XP is awarded only through trusted server-side logic.
12. Badge rules are evaluated.
13. Leaderboard totals update.

Submission statuses:

- draft
- submitted
- under_review
- needs_changes
- approved
- rejected

Store submission history so resubmitting does not erase previous versions or feedback.

Admin review supports:

- written feedback
- approval
- request changes
- rejection with reason
- optional manual bonus XP with a required explanation

Students must not receive the same assignment completion XP twice unless the owner intentionally resets the reward.

---

## 8. Gamification

Gamification must be simple, understandable, and difficult to exploit.

### 8.1 XP

Use an append-only XP event ledger.

Never store XP as a client-editable value.

XP event examples:

- assignment approved
- approved bonus
- badge reward
- owner correction
- XP reversal

Each XP event contains:

- portal ID
- user ID
- amount
- event type
- related assignment or submission
- created by
- reason
- server timestamp
- unique idempotency key

Calculate leaderboard totals from trusted XP events or maintain a server-controlled aggregate.

Default XP suggestions:

- first approved assignment: configured assignment reward
- thoughtful teacher bonus: 5–25 XP
- badge reward: optional
- no XP merely for opening pages or repeatedly clicking buttons

### 8.2 Levels

Use a predictable level curve.

Example:

- Level 1: 0 XP
- Level 2: 100 XP
- Level 3: 250 XP
- Level 4: 450 XP
- Level 5: 700 XP

The exact curve may be implemented through a reusable function.

Always show:

- current level
- current XP
- XP needed for next level
- progress bar
- a small celebration when leveling up

### 8.3 Badges

Include default badge templates such as:

- First Step — first approved assignment
- On a Roll — three approved assignments
- Resource Explorer — complete a resource-related assignment
- Early Bird — approved submission before a configured early deadline
- Perfect Week — all weekly assignments approved
- Class Champion — reaches a portal-defined XP milestone

Admins may create custom badges with:

- name
- description
- icon
- unlock condition
- optional XP reward
- active state

Badge-award logic must run on the server and be idempotent.

Avoid badges based on private or sensitive student information.

### 8.4 Celebrations

Use restrained micro-interactions:

- XP count animation
- badge unlock modal
- level-up animation
- progress-bar movement
- small confetti effect for meaningful achievements

Respect reduced-motion preferences.

Do not show constant animations that distract from classroom tasks.

---

## 9. Admin Editing Experience

Admins and owners should be able to manage the portal without entering a confusing CMS.

Use an **Edit Mode** accessible from the portal page.

Editing may use:

- slide-over panels
- modal forms
- inline editing
- drag-and-drop ordering with accessible keyboard alternatives

Admin tools:

- add content
- edit content
- duplicate content
- publish or unpublish
- archive
- delete
- reorder sections and cards
- preview as viewer
- preview as student

Every destructive action must have confirmation and clear consequences.

Autosave drafts where practical, but publishing should remain an intentional action.

Show who last edited important content and when.

---

## 10. Help, Tooltips, and Onboarding

The interface must actively teach users how to use it.

Include:

- first-time owner setup checklist
- first-time student welcome guide
- contextual tooltips
- empty-state guidance
- short field descriptions
- “What is this?” explanations for XP, badges, and leaderboard
- form validation written in plain language
- optional guided tour that can be skipped and reopened

Examples:

- “Pinned announcements stay at the top.”
- “Students can view this after you publish it.”
- “XP is awarded after you approve the submission.”
- “Only the portal owner can delete this portal.”

Tooltips must also work on touch devices and be accessible by keyboard.

---

## 11. UI and Visual Direction

Create a polished, modern, bright interface.

Design qualities:

- clean light theme
- generous whitespace
- large readable typography
- rounded but not overly bubbly components
- clear cards
- strong hierarchy
- friendly icons
- subtle depth
- restrained gradients
- smooth micro-interactions
- high contrast
- no clutter
- no dense enterprise-dashboard appearance

Brand hierarchy:

1. Portal name
2. Current task or section
3. Classroom content
4. Wise Portals branding

Wise Portals branding should be compact in the navigation or header and must never compete with the portal name.

Use portal accent colors carefully while preserving accessible contrast.

### Responsive behavior

Mobile:

- minimum comfortable touch targets
- single-column content
- sticky navigation
- no horizontal page overflow
- bottom sheets or full-screen dialogs for forms
- direct access to assignment submission
- compressed but readable leaderboard

Desktop:

- centered content container
- optional two-column layout for dashboard summary
- sticky section navigation or sidebar
- wider admin panels
- clear content grouping

Test at common widths from small phones through wide desktop screens.

---

## 12. Accessibility

Meet WCAG 2.2 AA where practical.

Requirements:

- semantic HTML
- keyboard navigation
- visible focus states
- proper labels and descriptions
- accessible dialogs
- screen-reader announcements for important submission and reward events
- text alternatives for images
- captions or descriptions for media where available
- contrast-compliant text
- reduced-motion support
- no color-only status communication

---

## 13. Security Requirements

Security is a core product requirement, not a final cleanup task.

### 13.1 Multi-Tenant Isolation

Every portal-owned table must include a portal ID.

Enable Row Level Security on every exposed table.

Policies must ensure:

- viewers only see published content permitted by portal visibility
- students only access portals they joined or content shared publicly
- students only create and read their own submissions, except public-safe leaderboard data
- admins only manage portals where they are active admins
- owners retain owner-only permissions
- content from one portal can never be accessed through another portal’s IDs

Do not rely only on hidden buttons or client-side role checks.

### 13.2 Server Authorization

Every mutation must verify authentication and authorization on the server.

Do not trust:

- role values sent from the client
- portal IDs without membership verification
- XP values sent from the browser
- submission ownership sent from the browser
- file paths generated by the browser

Middleware or route protection may improve UX, but sensitive server functions must independently verify permission.

### 13.3 Authentication

Support:

- email and password
- email verification
- secure password reset
- session refresh
- sign out from current device
- optional Google sign-in if implemented cleanly

Require recently authenticated sessions for high-risk owner actions such as ownership transfer or permanent deletion.

### 13.4 Input and Content Security

Validate all input with shared schemas.

Protect against:

- SQL injection through parameterized database APIs
- cross-site scripting
- unsafe HTML
- arbitrary iframe embedding
- malicious file names
- path traversal
- oversized files
- unsupported MIME types
- duplicate form submissions
- broken object-level authorization
- mass assignment
- open redirects

Render user-authored text as escaped text or sanitized restricted Markdown. Do not accept raw executable HTML.

### 13.5 File Security

Use separate logical storage paths by portal and user.

Assignment submission files must be private.

Use short-lived signed URLs after authorization.

Validate:

- file size
- extension
- detected MIME type where possible
- allowed file count

Use safe generated storage keys rather than raw file names.

Recommended initial limits:

- profile image: 2 MB
- resource image: 5 MB
- document: 15 MB
- submission total: 25 MB
- configurable allowed extensions

### 13.6 Abuse Prevention

Implement practical rate limiting for:

- login attempts
- signup
- password reset
- class-code joining
- invitation acceptance
- assignment submission
- file upload
- public portal reads when abusive traffic is detected

Add database constraints and idempotency protection for XP and badge events.

### 13.7 Audit Log

Record important actions:

- portal created
- portal settings changed
- admin added or removed
- ownership transferred
- content published or deleted
- assignment reviewed
- XP manually adjusted
- portal deleted or restored

Audit records must not be editable by normal portal members.

---

## 14. Suggested Data Model

Create normalized migrations with foreign keys, indexes, constraints, timestamps, and RLS.

### profiles

- id
- display_name
- username or nickname
- avatar_url
- created_at
- updated_at

### portals

- id
- owner_id
- name
- slug
- description
- icon
- cover_path
- accent
- visibility
- join_mode
- join_code_hash or secure equivalent
- leaderboard_visibility
- leaderboard_name_mode
- deleted_at
- created_at
- updated_at

### portal_members

- portal_id
- user_id
- role: owner, admin, student
- status: invited, active, suspended
- joined_at
- created_at

Enforce one active owner per portal through database-safe logic.

### announcements

- id
- portal_id
- title
- body
- importance
- is_pinned
- status
- publish_at
- created_by
- updated_by
- created_at
- updated_at
- archived_at

### assignments

- id
- portal_id
- title
- summary
- instructions
- due_at
- xp_reward
- submission_config
- late_policy
- resubmission_policy
- status
- created_by
- updated_by
- published_at
- created_at
- updated_at

### assignment_attachments

- id
- assignment_id
- type
- title
- url_or_storage_path
- created_at

### submissions

- id
- portal_id
- assignment_id
- student_id
- current_version
- status
- submitted_at
- reviewed_at
- reviewed_by
- created_at
- updated_at

Add a unique constraint that prevents invalid duplicate active submissions while still supporting versions.

### submission_versions

- id
- submission_id
- version_number
- text_response
- url_response
- submitted_at
- created_at

### submission_files

- id
- submission_version_id
- storage_path
- original_name
- mime_type
- size_bytes
- created_at

### submission_feedback

- id
- submission_id
- author_id
- message
- decision
- created_at

### resources

- id
- portal_id
- title
- description
- resource_type
- url
- storage_path
- thumbnail_path
- category
- is_featured
- status
- sort_order
- created_by
- created_at
- updated_at

### media_items

- id
- portal_id
- title
- caption
- media_type
- source_url
- storage_path
- thumbnail_path
- status
- sort_order
- created_by
- created_at
- updated_at

### xp_events

- id
- portal_id
- user_id
- amount
- event_type
- assignment_id
- submission_id
- badge_id
- created_by
- reason
- idempotency_key
- created_at

Use a unique constraint on the idempotency key.

### badges

- id
- portal_id
- name
- description
- icon
- rule_type
- rule_config
- xp_reward
- is_active
- created_by
- created_at
- updated_at

Allow system badge templates and portal-specific custom badges.

### user_badges

- id
- portal_id
- user_id
- badge_id
- awarded_by
- awarded_at
- source_reference

Prevent accidental duplicate badge awards.

### audit_logs

- id
- portal_id
- actor_id
- action
- entity_type
- entity_id
- safe_metadata
- created_at

Add indexes for portal ID, user ID, assignment ID, status, publish time, due date, and leaderboard queries.

---

## 15. Required Screens and States

Build all necessary states, not only happy paths.

Required experiences:

- minimal landing page
- signup
- login
- email verification notice
- forgot password
- reset password
- create portal
- join portal
- public portal view
- private portal access request or denial
- student portal view
- admin Edit Mode
- owner settings
- assignment submission
- submission success
- submission history
- teacher review
- user profile and badges
- empty portal
- empty announcement section
- empty assignment section
- no leaderboard participants
- loading skeletons
- not found
- unauthorized
- server error
- offline or failed request recovery

---

## 16. Performance and Quality

Requirements:

- fast initial portal load
- server-render public portal content where appropriate
- paginate or progressively load long lists
- optimize images
- lazy-load heavy media
- avoid unnecessary client components
- prevent layout shift
- provide optimistic UI only where rollback is safe
- use database indexes
- keep bundle size reasonable
- work acceptably on low-end Android devices
- provide clear retry behavior for failed uploads and mutations

Do not fetch private portal data before access has been verified.

---

## 17. Search and Organization

Keep the MVP simple but usable when content grows.

Provide:

- assignment filters: active, completed, needs changes, closed
- resource category filters
- search within portal resources and assignments
- pinned and featured content
- admin-controlled ordering

Do not build a complex global search engine.

---

## 18. Notifications

Include lightweight in-app notifications for:

- new assignment
- assignment due soon
- submission approved
- changes requested
- badge unlocked
- level gained
- student invited
- role changed

Email notifications may be included for important account and invitation actions, but a large notification system is not required for the first release.

---

## 19. Data Privacy

Collect only information necessary for the application.

Do not expose:

- email addresses on leaderboards
- private submission files to viewers
- private feedback to other students
- private membership details on public pages
- internal storage paths
- secret keys
- owner-only audit details

Allow a student to choose a leaderboard nickname where the owner enables nickname mode.

Provide a simple account deletion and portal data export path.

---

## 20. Non-Goals for the First Release

Do not build:

- live video classes
- real-time classroom chat
- direct student-to-student messaging
- payment subscriptions
- parent accounts
- school-wide gradebooks
- complex academic grading standards
- attendance tracking
- AI grading
- plagiarism detection
- native mobile apps
- a large plugin system

Architect cleanly enough for future expansion, but do not implement speculative features.

---

## 21. Seed Data and Demonstration

Include seed data for one demonstration portal:

**Portal:** AI Summer Camp — Batch 4

Seed:

- three announcements
- four assignments in different states
- six resources
- four media items
- at least eight demo students
- XP events
- multiple badges
- weekly and all-time leaderboard examples

Do not expose demo accounts or insecure credentials in production.

---

## 22. Testing Requirements

Add meaningful tests for critical logic.

At minimum test:

- role and permission helpers
- owner-only actions
- portal tenant isolation
- public, unlisted, and private visibility
- assignment submission authorization
- file access authorization
- duplicate XP prevention
- duplicate badge prevention
- leaderboard calculation
- ownership transfer
- portal deletion restrictions
- input validation

Add end-to-end coverage for:

1. Owner creates a portal.
2. Owner publishes an assignment.
3. Student joins using a class code.
4. Student submits work.
5. Admin requests changes.
6. Student resubmits.
7. Admin approves.
8. XP is awarded once.
9. Badge unlocks.
10. Leaderboard updates.
11. Viewer opens the shared public portal but cannot submit.

---

## 23. Delivery Requirements

Deliver a complete repository containing:

- working Next.js application
- responsive production-quality UI
- Supabase database migrations
- complete RLS policies
- storage bucket policies
- seed script
- environment example file
- typed database definitions
- validation schemas
- reusable permission helpers
- tests
- README
- local setup instructions
- Supabase setup instructions
- deployment instructions
- security notes
- architecture summary

The README must explain:

- required environment variables
- how to create the Supabase project
- how to apply migrations
- how to seed demo data
- how to run locally
- how to run tests
- how to deploy to Vercel
- how roles and RLS work
- how private file access works

Do not leave core features as TODO comments.

---

## 24. Definition of Done

The build is complete only when:

- multiple independent portals can exist
- data cannot leak between portals
- each portal has exactly one owner
- owners can manage admins and delete their portal
- admins can update announcements, assignments, links, resources, media, and portal presentation
- viewers can open shared portals according to visibility settings
- students can sign up, join, submit assignments, receive feedback, earn XP, unlock badges, and view the leaderboard
- XP and badges cannot be granted by manipulating client requests
- private files require authorized signed access
- the primary portal experience works as one clear page
- mobile and desktop layouts are polished
- onboarding, tooltips, loading states, empty states, and errors are implemented
- critical authorization and gamification logic is tested
- the project runs from documented setup instructions
- no core workflow is mocked or disconnected

---

## Final Build Direction

Create Wise Portals as a small, focused product with strong foundations.

Prioritize, in order:

1. security and portal isolation
2. effortless classroom usability
3. complete end-to-end workflows
4. mobile responsiveness
5. clear admin management
6. motivating gamification
7. polished visual design
8. maintainable architecture

The result should feel simple to a child, useful to a teacher, safe to an owner, and trustworthy enough to deploy.
