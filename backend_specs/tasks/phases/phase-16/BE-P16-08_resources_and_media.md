```slc
@block TASK BE-P16-08
priority: medium
intent: "propose_resource (links) and propose_media (videos and image links)"
scope: phase-16
depends_on: [BE-P16-02, contract/agent_tools_content.agent_tools_content]
estimate: 120

content:
  - "propose_resource: add_link, update, publish, unpublish, feature, unfeature, archive, delete"
  - "propose_media: add_video (parseEmbed at propose time), add_image (https url), update, publish, unpublish, archive, delete"

acceptance_criteria:
  unit:
    - "javascript:, data: and //host refused before a card"
    - "a YouTube watch link becomes the canonical embed url on the card; an unsupported host is refused"
  live:
    - "add a link -> draft row; publish -> published; delete -> gone"
    - "add a YouTube video -> media row with the embed url"
@end
```
