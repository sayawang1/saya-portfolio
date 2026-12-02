// 文章 / 演示 视图切换
function showView(which){
  var article = document.getElementById('article');
  var demo = document.getElementById('demo');
  var buttons = document.querySelectorAll('.viewbar button');
  if(which === 'demo'){
    if(article) article.style.display = 'none';
    if(demo) demo.classList.add('show');
    buttons[0].classList.remove('active');
    buttons[1].classList.add('active');
    // 演示区首次显示时才加载 iframe，避免首屏无谓请求
    if(demo && !demo.dataset.loaded){
      var frame = demo.querySelector('iframe');
      if(frame && frame.dataset.src){
        frame.src = frame.dataset.src;
        delete frame.dataset.src;
      }
      demo.dataset.loaded = '1';
    }
    window.scrollTo({top:0, behavior:'smooth'});
  } else {
    if(article) article.style.display = 'block';
    if(demo) demo.classList.remove('show');
    buttons[0].classList.add('active');
    buttons[1].classList.remove('active');
    window.scrollTo({top:0, behavior:'smooth'});
  }
}
