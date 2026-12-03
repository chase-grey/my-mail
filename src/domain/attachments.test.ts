import { describe, expect, it } from 'vitest'
import { isPicture, namedFiles, pictureLimit, placeAttachments, showsEmbedded, withEmbedded, type Attachment } from './attachments'

const file = (id: string, type: string, contentId?: string, size = 2048): Attachment => ({ id, name: `${id}.bin`, size, type, contentId })

describe('attachments', () => {
  const html = '<p>hi</p><img src="cid:Photo1@phone"><img src="cid:logo%40shop.example"><img src="cid:gone@x">'

  it('shows a picture the text places in the text, and lists everything else', () => {
    const list = [file('photo', 'image/jpeg', '<photo1@PHONE>'), file('logo', 'image/png', 'logo@shop.example'), file('tax', 'application/pdf'), file('loose', 'image/png', 'never@placed'), file('doc', 'application/pdf', 'gone@x')]
    const { embedded, files } = placeAttachments(list, html)
    expect(embedded.map((item) => item.id)).toEqual(['photo', 'logo'])
    expect(files.map((item) => item.id)).toEqual(['tax', 'loose', 'doc'])
  })

  it('lists every file when the message is text, so a picture marked inline is never lost', () => {
    const list = [file('photo', 'image/jpeg', 'photo1@phone')]
    expect(placeAttachments(list).files).toEqual(list)
    expect(placeAttachments(list, '<p>no pictures</p>').files).toEqual(list)
  })

  it('lists a picture too large to fetch without a tap', () => {
    const big = file('photo', 'image/jpeg', 'photo1@phone', pictureLimit + 1)
    expect(isPicture(big)).toBe(false)
    expect(placeAttachments([big], html).files).toEqual([big])
  })

  it('puts the picture where its reference was and leaves unknown references alone', () => {
    const shown = withEmbedded(html, { '<photo1@PHONE>': 'data:image/jpeg;base64,AAAA', 'logo@shop.example': 'data:image/png;base64,BBBB' })
    expect(shown).toBe('<p>hi</p><img src="data:image/jpeg;base64,AAAA"><img src="data:image/png;base64,BBBB"><img src="cid:gone@x">')
    expect(withEmbedded(html, {})).toBe(html)
  })

  it('names the files on a row, leaving out pictures set in the text unless they are all there is', () => {
    const photo = file('photo', 'image/jpeg', 'photo1@phone')
    expect(namedFiles([photo, file('tax', 'application/pdf'), file('doc', 'application/pdf', 'gone@x')])).toEqual(['tax.bin', 'doc.bin'])
    expect(namedFiles([photo])).toEqual(['photo.bin'])
    expect(namedFiles([])).toEqual([])
  })

  it('knows markup that places a picture of its own', () => {
    expect(showsEmbedded(html)).toBe(true)
    expect(showsEmbedded('<img src="https://example.com/a.png">')).toBe(false)
  })
})
