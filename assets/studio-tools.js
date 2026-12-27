const checklist = document.querySelector('#proba')
if (checklist) {
  const options = [...checklist.querySelectorAll('input[type="checkbox"]')]
  function count() {
    checklist.querySelector('output').value = options.filter(item => item.checked).length + ' z ' + options.length
  }
  checklist.addEventListener('change', count)
  checklist.querySelector('button').addEventListener('click', () => {
    options.forEach(item => { item.checked = false })
    count()
  })
  count()
}
const form = document.querySelector('#kalkulator')
if (form) {
  const result = form.querySelector('output')
  const format = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 })
  function update() {
    if (!form.checkValidity()) {
      result.value = 'Sprawdź wartości w polach. Wpisz dodatni upload, bitrate obrazu oraz czas od 1 do 1440 minut.'
      return
    }
    const {up, video, audio, minutes} = form.elements
    const total = video.valueAsNumber + audio.valueAsNumber
    const available = Math.floor(up.valueAsNumber * 1000 * 0.75)
    const transfer = total * minutes.valueAsNumber * 60 / 8e6
    const message = available >= total
      ? 'Ustawienia mieszczą się w założonym budżecie łącza.'
      : available <= audio.valueAsNumber
        ? 'Przy takim uploadzie brakuje miejsca na wideo po doliczeniu audio.'
        : 'Aby zachować zapas, obniż bitrate wideo do ' + format.format(available - audio.valueAsNumber) + ' kb/s lub mniej.'
    result.value = 'Obraz i audio łącznie zajmują ' + format.format(total) + ' kb/s. Transfer wyniesie ok. ' +
      (transfer < 0.01 ? format.format(transfer * 1000) + ' MB' : format.format(transfer) + ' GB') + '. ' + message
  }
  form.addEventListener('input', update)
  form.addEventListener('submit', event => { event.preventDefault(); update() })
  update()
}
