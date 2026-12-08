# Caderno de Estudos

Painel de estudos de odontologia com três cadernos separados:

- **Faculdade**: PCD e Odontopediatria, com cronograma, simulados com gabarito comentado, fixação por aula, resumos, registro de erros, evolução e Pomodoro.
- **Residência em CTBMF**: trilha de 27 temas com resumos, cronograma de 46 semanas para 2027, páginas da UFMG (Enare), UEL, UEM e UNESP, provas de treino no formato oficial de cada seleção, simulados por banca, aulas interativas para os 27 temas (slides, figura interativa, casos clínicos, verdadeiro ou falso e 10 questões cada) e Minhas provas.
- **Tomografia**: 8 aulas em 4 módulos para aprender do zero (fundamentos, planos e anatomia, aplicações em cirurgia, artefatos e laudo), visualizador com seis exames simulados dos maxilares, feitos a partir de uma anatomia esculpida em 0,5 mm (cortes axial, coronal e sagital, panorâmica reconstruída com espessura fina, média ou espessa, canal mandibular destacável, cortes transversais, régua e reconstrução 3D em superfície, volume ou MIP) e leitura de exames reais em DICOM sem compressão, feita só no aparelho.
- **Concurso**: trilha de temas para concurso público de cirurgião-dentista.

## Visual

Tema claro em azul-marinho, grafite e areia, com detalhes em bronze, no estilo de planner de estudos: menu escuro flutuante, saudação do dia, cartões pastel e, nos painéis, uma agenda com calendário do mês e o que há em cada dia. O tema Noturno (grafite com bronze) fica em Backup e ajustes, junto com o nome usado na saudação.

## Onde o progresso fica salvo

- **Dentro do Claude** (artefato): na conta, igual no celular e no computador.
- **Aberto por aqui (GitHub Pages ou no computador)**: no navegador de cada aparelho. Limpar os dados do navegador ou usar aba anônima apaga o progresso. Para levar de um aparelho para outro: **Backup e ajustes → Baixar backup** em um e **Restaurar** no outro.

Fora do Claude não funcionam a correção de dissertativas pelo Claude e o envio de arquivos em Minhas provas. A folha de respostas funciona.

## Arquivos

```
index.html          a página inteira
figs.js             figuras interativas das aulas (desenhos em SVG)
tomo.js             visualizador de tomografia: exames simulados, leitor DICOM e reconstrução 3D
g3d.js              modelos 3D das aulas (mandíbula, terceiro molar e ATM)
data/               conteúdo em JSON
  plano.json, fixacao.json, simulados.json, resumos.json, topicos.json   faculdade
  residencia.json     trilha da residência
  resumos-res.json    resumo de cada tema da residência
  instituicoes.json   UFMG, UEL, UEM e UNESP: seleção, datas estimadas, bibliografia
  cronograma-res.json cronograma de 2027
  simulados-res.json  simulados curtos por banca
  provas-treino.json  provas de treino no formato oficial
  aulas.json          aulas interativas
  tomografia.json     módulos da aba Tomografia
  concurso.json       trilha do concurso
  tc/                 exames simulados: base.txt (exame normal) e um bloco por caso, em gzip codificado em base64
  g3/                 malhas dos modelos 3D das aulas, no mesmo formato
ferramentas/anatomia/  scripts em Python (numpy, scipy, scikit-image) que esculpem a anatomia
                       e geram data/tc e data/g3: volume.py <caso>, depois exportar.py e malhas.py
```

Para abrir no computador, dentro desta pasta: `python3 -m http.server 8000` e acesse `http://localhost:8000`.

As questões das provas de treino e dos simulados foram escritas para o caderno, no formato de cada seleção. Não são provas oficiais.
