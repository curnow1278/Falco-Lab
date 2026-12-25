// Render only lesson content; glossary entries remain untrusted plain text.
function displayMath(id,tex){
  katex.render(tex,document.getElementById(id),{displayMode:true,trust:false,throwOnError:true});
}
renderMathInElement(document.querySelector('main'),{
  delimiters:[{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false}],
  trust:false,throwOnError:true
});
