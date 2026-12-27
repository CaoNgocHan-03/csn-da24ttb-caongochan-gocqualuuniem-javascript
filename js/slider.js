export function initSlider(id, delay = 4000) {
    const slider = document.getElementById(id);
    if (!slider) return;

    const slides = slider.querySelectorAll('.slide');
    let current = 0;
    let timer;

    // Tự tạo chấm tròn theo số ảnh
    const dotsBox = document.createElement('div');
    dotsBox.className = 'slider-dots';

    const dots = Array.from(slides, (slide, index) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', `Xem ảnh ${index + 1}`);
        const thumb = document.createElement('img');
        thumb.src = slide.src;
        thumb.alt = '';
        dot.appendChild(thumb);
        dot.addEventListener('click', () => {
            show(index);
            play(); // bấm chấm thì tự chạy lại
        });
        dotsBox.appendChild(dot);
        return dot;
    });
    slider.appendChild(dotsBox);

    function show(index) {
        slides[current].classList.remove('active');
        dots[current].classList.remove('active');
        current = (index + slides.length) % slides.length;
        slides[current].classList.add('active');
        dots[current].classList.add('active');
    }

    function stop() {
        clearInterval(timer);
    }

    function play() {
        stop();
        timer = setInterval(() => show(current + 1), delay);
    }

    function manual(step) {
        stop(); // bấm mũi tên thì đứng lại
        show(current + step);
    }

    slider.querySelector('.prev').addEventListener('click', () => manual(-1));
    slider.querySelector('.next').addEventListener('click', () => manual(1));

    show(0);
    play();
}