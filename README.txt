Chinese Vocab Handwriting Trainer (local web app)

Run it:
1) Open a terminal in this folder.
2) Start a local server:
   - Windows (Python):  py -m http.server 8000
   - Or:               python -m http.server 8000
3) Open in your browser:
   http://localhost:8000

Edit vocab:
- Open vocab.json and add entries like:
  {"hanzi":"猫","pinyin":"māo","meaning":"cat"}

Notes:
- Handwriting checking uses HanziWriter via CDN.
- If you are offline or the CDN is blocked, the app won’t be able to load stroke data.
