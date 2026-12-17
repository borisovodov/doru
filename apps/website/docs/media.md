# Media

A media record is one image file (or an external image link), its title and
historical date, and the records it is linked to. The **Media** view lists the
whole library; click a media record to open its tab.

## Adding media

**Add media** opens a menu with two choices:

- **From computer…** opens a multi-select file picker for JPEG and AVIF
  images. JPEG images are converted to AVIF; AVIF files are kept as they are.
  Each file is stored under `media/` next to the `.doru` file. Files are
  named by their content, so adding the same image twice shares one file.
  Unsupported files are skipped, and the app rejects files over 100 MB, images
  over 100 megapixels, and animated AVIF files.
- **From link** asks for a direct `http(s)` link to a JPEG or AVIF image. Dóru
  downloads the image and stores it as a local AVIF copy; the source link is
  not kept on the record. If the link fails the download or is not a supported
  image, an error is shown and nothing is added.

Media can also be added directly from a record's **Media** section with its
**Add media** control.

## Media records

The media tab shows the preview, **Title** and **Date** fields, and the
**Related to** picker. A media record can be linked to one or more persons,
families, events, sources, places, or tasks. **Notes**, **Source Citations**,
and **Tasks** attach records to the media itself. Media has no contacts
section.

**Delete media** asks for confirmation and removes the record and, when no
other record references it, its local file copy. Deleting the file copy cannot
be undone, even though undo restores the database record. An external media
reference with no local file (for example a failed remote download from an
imported GEDCOM file) shows a placeholder image.

## Main photo and links

On a record's **Media** section, tiles show the linked images:

- The star **Make main photo** chooses the record's main photo, which is then
  shown on the card or header. The first visible linked local image is used
  when no primary link is set.
- **Open media** opens the media tab.
- **Detach from this record** removes only this link, including the last one;
  the media record stays in the library.
- **Delete media** removes the media record and its unreferenced file copy.
- **Attach existing media** links an existing media record to this record.

Deleting a target record removes only its links, so media can remain without
links and is still listed in the Media view. In an imported GEDCOM file, an
`OBJE` record with several files becomes one media card per file; `TRAN`
alternative formats are not imported.
