# Unit 2: NLP Methods for Clinical Text Processing

An interactive study site for Unit 2 of *Natural Language Processing in Healthcare*, written for learners from medical and health-science backgrounds.

## Contents

| Section | Title |
|---|---|
| 2.0 | Overview: From Clinical Text to Structured Data |
| 2.1 | Named Entity Recognition: Concepts and Entity Types |
| 2.2 | Annotation and Sequence Labelling for NER |
| 2.3 | NER Methods and Evaluation |
| 2.4 | Concept Normalization: Principles and Methods |
| 2.5 | The Unified Medical Language System (UMLS) |
| 2.6 | SNOMED CT for Clinical Concept Representation |
| 2.7 | Relation Extraction: Types of Clinical Relations |
| 2.8 | Relation Extraction: Methods and Applications |
| 2.9 | Text Classification in Health Contexts |
| 2.10 | Sentiment Analysis in Health Contexts |

Each section has learning outcomes, a brief and an in-depth explanation, a case study, a summary, three review questions (two multiple-choice with feedback, one short answer with a model answer) and references.

## Using the site

- **Zoom sets the depth of reading.**
  - **Overview:** a one-sentence summary of the section and the unit contents.
  - **Brief:** learning outcomes, a short explanation and the summary.
  - **In-depth:** full notes, the case study, review questions and references.
- **Two maps, switchable at the top right.**
  - **Globe:** drag it in any direction; the section facing you is shown in the panel.
  - **Hospital:** each section is a room in one of four wings: Identification (NER), Coding (normalization), Linking (relations) and Triage (classification and sentiment).
- **Previous / Next** buttons move through the sections in order.
- **Case study:** a fictional discharge summary (Mrs. S.P., heart failure with type 2 diabetes and hypertension). Every section applies its method to this note.
- **Practice workbench:** learners can work on the case study or their own text across five tabs:
  1. **Entities:** highlighted entities and BIO labels.
  2. **Annotate:** learners mark entities themselves and receive precision, recall and F1 under exact and partial matching.
  3. **Normalize:** concepts with UMLS and SNOMED CT identifiers, plus a candidate-ranking exercise.
  4. **Relations:** rule-based relation extraction.
  5. **Classify:** phenotype and smoking-status classification, and a general vs health-adjusted sentiment comparison.
- Light theme with a dark-mode toggle. The site works on phones, tablets and desktops.

## Files (all at the top level of the repository)

```
index.html       Page layout
style.css        Themes and phone/tablet layouts
app.js           Sections, panel, zoom levels, review questions, data loading
globe.js         Globe map
hospital.js      Hospital map (room positions are in topics.json)
workbench.js     Practice workbench
topics.json      All teaching content, the case study, and the hospital floor plan
workbench.json   Workbench dictionary, concept identifiers, rules, samples and sentiment lexicons
icon.svg         Icon
manifest.json    Allows "Add to Home Screen" on phones
.nojekyll        Tells GitHub Pages to serve files as they are (optional)
README.md        This file
```

## Publishing on GitHub Pages

1. Create a new **public** repository, for example `clinical-nlp-methods`.
2. Choose **Add file → Upload files**, select all the files above together, and commit. Every file must sit next to `index.html`, with no folders.
3. Open the repository's **Settings** tab, then **Pages**. Choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and click **Save**.
4. After a minute or two the page shows the address of the live site:
   `https://<your-username>.github.io/<repository-name>/`

This unit can live in its own repository alongside the Unit 1 site, or in a second folder-free repository. Theme and map choices are stored separately for each unit.

## Editing

- **Unit number, title and course name** are at the top of `topics.json` (`course`, `unit`, `title`).
- **Section text:** each section in `topics.json` has the fields `section`, `title`, `short` (the label used on the maps), `one`, `outcomes`, `brief`, `deep`, `case`, `summary`, `questions`, `refs`, `related` and `room`.
- **Review questions:**
  - Multiple-choice questions use `"type": "mcq"` with `options`, `answer` (counting from 0) and `explain`.
  - Short-answer questions use `"type": "short"` with a model `answer`.
- **Workbench vocabulary:** add terms to `entities` in `workbench.json` as `["term", "TYPE", "conceptKey"]`, and the concept to `concepts`.

Check the JSON with any JSON validator before committing; a missing comma stops the site from loading.

## Preview on your own computer

Run `python -m http.server 8000` in the folder and open `http://localhost:8000`. Opening `index.html` by double-clicking will not load the data files.

## Notes for teachers

- The case study is fictional and for teaching only.
- UMLS CUIs and SNOMED CT identifiers are included for illustration. Confirm them in the current UMLS and SNOMED CT releases before using them in assessed work or research. Some identifiers are deliberately left for learners to look up.
- The workbench is a transparent teaching tool, not a clinical system.
