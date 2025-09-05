// Dynamic Table of Contents generation & active heading highlight
(function(){
	const article = document.getElementById('doc-article');
	const list = document.getElementById('toc-list');
	if(!article || !list) return;
	const headings = [...article.querySelectorAll('h2, h3')];
	if(!headings.length) return;
	const frag = document.createDocumentFragment();
	headings.forEach(h => {
		if(!h.id){
			h.id = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
		}
		const li = document.createElement('li');
		li.className = 'lvl-' + (h.tagName === 'H2' ? '2' : '3');
		const a = document.createElement('a');
		a.href = '#' + h.id;
		a.textContent = h.textContent.replace(/#/g,'').trim();
		li.appendChild(a);
		frag.appendChild(li);
	});
	list.appendChild(frag);

	// Scroll spy
	const links = [...list.querySelectorAll('a')];
	const io = new IntersectionObserver(entries => {
		entries.forEach(entry => {
			if(entry.isIntersecting){
				links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + entry.target.id));
			}
		});
	}, {rootMargin:'0px 0px -70% 0px', threshold:0});
	headings.forEach(h => io.observe(h));
})();

// Contact form handler (progressive enhancement)
(function(){
	const form = document.getElementById('contact-form');
	if(!form) return;
	const statusEl = document.getElementById('cf-status');
	const sendingEl = document.getElementById('cf-sending');
	const submitBtn = document.getElementById('cf-submit');
	const cfg = window.GF_CONTACT_CFG || { endpoint: '{{ site.contact_form.endpoint | escape }}', to: '{{ site.contact_form.to | escape }}', subject_prefix: '{{ site.contact_form.subject_prefix | escape }}' };

	function setStatus(msg, type){
		if(!statusEl) return;
		statusEl.textContent = msg;
		statusEl.className = 'form-status ' + (type||'');
	}
	form.addEventListener('submit', async (e)=>{
		e.preventDefault();
		setStatus('', '');
		const fd = new FormData(form);
		// Honeypot check
		if(fd.get('website')){ return; }
		// Basic validation
		const required = ['name','email','subject','message'];
		for(const r of required){
			if(!fd.get(r) || !String(fd.get(r)).trim()){
				setStatus('Please complete all required fields.', 'error');
				return;
			}
		}
		// Email pattern minimal check
		if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fd.get('email'))){
			setStatus('Please enter a valid email address.', 'error');
			return;
		}
		submitBtn.disabled = true; sendingEl.hidden = false;
		const payload = {
			name: fd.get('name').toString().trim(),
			email: fd.get('email').toString().trim(),
			reason: fd.get('reason')||'',
			subject: fd.get('subject').toString().trim(),
			message: fd.get('message').toString().trim(),
			copy: !!fd.get('copy'),
			time: new Date().toISOString()
		};

		// If no endpoint, fallback to mailto composition.
		if(!cfg.endpoint){
			const mailtoSubject = encodeURIComponent((cfg.subject_prefix? cfg.subject_prefix + ': ' : '') + payload.subject + (payload.reason? ' ['+payload.reason+']':''));
			const body = `From: ${payload.name} <${payload.email}>%0D%0AReason: ${payload.reason}%0D%0A%0D%0A${encodeURIComponent(payload.message)}`;
			window.location.href = `mailto:${cfg.to}?subject=${mailtoSubject}&body=${body}`;
			setStatus('Opening mail client… If it does not open, email us directly.', 'ok');
			submitBtn.disabled = false; sendingEl.hidden = true;
			return;
		}

		try{
			const res = await fetch(cfg.endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload)});
			if(!res.ok) throw new Error('Network or service error');
			form.reset();
			setStatus('Message sent successfully. We\'ll be in touch soon.', 'ok');
		}catch(err){
			console.error(err);
			setStatus('There was a problem sending your message. Please email us directly.', 'error');
		}finally{
			submitBtn.disabled = false; sendingEl.hidden = true;
		}
	});
})();

