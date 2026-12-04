# Character assets

Drop your Uma Musume character art here, then wire each slot in
`index.html` by setting its `data-src`:

```html
<figure class="runner" data-3d data-src="assets/images/characters/special-week.png">
```

Behaviour:

- Image found → fades in and hides the placeholder.
- Image missing / `data-src` empty → the "ASSET PENDING" placeholder stays.

Recommended: PNG with transparency, 3:4 portrait ratio (e.g. 900×1200),
`object-fit: cover` crops from the top.
