# Backend CONTRACT — Agent tools: announcements, resources, media (WARM)

```slc
@block CONTRACT agent_tools_content
priority: high
intent: "propose_announcement, propose_resource, propose_media (ops): inputs, preview, guard, executor"
scope: phase-16
depends_on: [contract/agent_tools_api.agent_tools_api, contract/announcements_api.announcements_api, contract/resources_api.resources_api, contract/media_api.media_api]

content:
  tools:
    - name: propose_announcement     # AGT-16..19
      fields: "op: create | update | publish | unpublish | pin | unpin | archive | delete, announcement_id?, title?, body? (Markdown), importance?: normal|important|urgent, pin?, publish?"
      warns: "publish -> 'Everyone in the classroom gets a notification and an email'"
      executes: "createAnnouncementAction | updateAnnouncementAction | setAnnouncementPublishAction | setAnnouncementPinAction | archiveAnnouncementAction | deleteAnnouncementAction"

    - name: propose_resource         # AGT-20..22
      fields: "op: add_link | update | publish | unpublish | feature | unfeature | archive | delete, resource_id?, title?, url?, description?, type?: link|document|pdf|presentation|repo|tool|website, category?, class_id?, publish?"
      refuses: "non-http(s) url, before a card is made"
      executes: "createResourceAction | updateResourceAction | deleteResourceAction"

    - name: propose_media            # AGT-24
      fields: "op: add_video | add_image | update | publish | unpublish | archive | delete, media_id?, title?, url?, caption?, category?, class_id?, publish?"
      add_video: "YouTube, Vimeo, Loom, Google Drive/Slides/Docs, Dailymotion, Streamable, Canva, Spotify, SoundCloud: checked with parseEmbed at propose time, so an unsupported link is refused before a card"
      add_image: "https image url (media_type image, source_url)"
      warns: "publish -> students get a new-media notification"
      executes: "createMediaAction | updateMediaAction | deleteMediaAction"

  reads_changed:
    list_announcements: "id for teachers; drafts for teachers"
    list_materials: "STU-06, shared; teachers also see drafts and ids"
@end
```
