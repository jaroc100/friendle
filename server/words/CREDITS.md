# Word list sources

The lists in this folder were generated once from:

- **Word frequencies:** [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (2018 OpenSubtitles data), content licensed CC BY-SA 4.0.
- **English dictionary filter:** [`dictionary-en`](https://github.com/wooorm/dictionaries) (SCOWL / Hunspell, MIT and BSD).
- **German dictionary filter:** [`dictionary-de`](https://github.com/wooorm/dictionaries) (igerman98 by Björn Jacke, GPL-2.0 or GPL-3.0).

`*-answers.txt` holds the most common 5-letter words that are also dictionary base forms
(English: 2,000, German: 1,200), minus a small blocklist of slurs and slang.
`*-guesses.txt` holds every 5-letter word from both sources and is used to accept guesses.
German words with ß are left out, so the keyboard needs only Ä, Ö and Ü.
Edit the answer files freely to curate them.
