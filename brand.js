/* Nome permanente; altere somente version em futuras versões. */
const EduQRBrand=Object.freeze({name:'EduQR 2027',version:'2027.1'});
document.querySelectorAll('[data-eduqr-version]').forEach(el=>{el.textContent='Versão '+EduQRBrand.version});
