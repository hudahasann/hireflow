const PDF = require('pdfkit');

function buildDocumentPdf(docType, data, company, res) {
  const d = new PDF({ margin: 60 });
  res.type('pdf');
  d.pipe(res);

  d.rect(0, 0, d.page.width, 82).fill('#0f6b5c');
  d.fillColor('#ffffff').fontSize(20).font('Helvetica-Bold').text(company || 'HireFlow Corp', 60, 26);
  d.fontSize(10).font('Helvetica').text('Human Resources & Talent Operations', 60, 52);

  d.moveDown(3);
  d.fillColor('#5d6b67').fontSize(10).text(`Date: ${new Date(data.date || Date.now()).toDateString()}`, 60, 105);
  d.fillColor('#16221f').fontSize(16).font('Helvetica-Bold').text(docType.toUpperCase(), 60, 130);
  d.moveTo(60, 152).lineTo(550, 152).strokeColor('#dbe8e1').stroke();

  d.moveDown(1.5);
  d.font('Helvetica').fontSize(11.5).fillColor('#16221f').lineGap(5);

  const name = data.recipientName || data.name || 'Candidate / Employee';
  const position = data.designation || data.position || data.jobTitle || 'Team Member';
  const dept = data.department || 'General Operations';
  const rawSal = String(data.salary || '').trim();
  const salary = !rawSal ? 'As per company policy' : (/^pkr\b/i.test(rawSal) ? rawSal : `PKR ${rawSal}`);
  const joining = data.joiningDate || 'Immediate';

  if (docType === 'Offer Letter') {
    d.text(`Dear ${name},`).moveDown()
     .text(`We are delighted to offer you the position of ${position} in the ${dept} department at ${company}. After reviewing your qualifications and interview performance, we are confident you will make a strong contribution to our team.`).moveDown()
     .text(`Compensation & Terms:`).moveDown(0.3)
     .text(`- Designation: ${position}`)
     .text(`- Department: ${dept}`)
     .text(`- Monthly Salary: ${salary}`)
     .text(`- Proposed Joining Date: ${joining}`).moveDown()
     .text(`This offer is contingent upon standard background and document verification. Please confirm your acceptance within 7 days of receiving this letter.`).moveDown(2);
  } else if (docType === 'Appointment Letter') {
    d.text(`Dear ${name},`).moveDown()
     .text(`Following your acceptance of our offer, ${company} formally appoints you to the role of ${position} (${dept} Department), effective ${joining}.`).moveDown()
     .text(`Employee ID: ${data.employeeCode || 'Assigned upon onboarding'}`)
     .text(`Remuneration: ${salary} per month`)
     .text(`Probation Period: ${data.probation || '3 Months'} from the date of joining`).moveDown()
     .text(`You will be governed by the standard HR policies, confidentiality obligations, and code of conduct of ${company}. Welcome aboard!`).moveDown(2);
  } else if (docType === 'Rejection Letter') {
    d.text(`Dear ${name},`).moveDown()
     .text(`Thank you for taking the time to apply and interview for the ${position} position at ${company}.`).moveDown()
     .text(`After careful consideration of all applicants, we have decided to move forward with candidates whose profiles more closely align with our current requirements. We truly appreciate your interest in ${company} and will keep your profile in our talent pool for future opportunities.`).moveDown(2);
  } else if (docType === 'Experience Certificate') {
    d.text(`TO WHOM IT MAY CONCERN`).moveDown()
     .text(`This is to certify that ${name} (Employee ID: ${data.employeeCode || 'N/A'}) was employed with ${company} as ${position} in the ${dept} department from ${joining} to ${data.endDate || new Date().toDateString()}.`).moveDown()
     .text(`During their tenure, ${name} demonstrated professionalism, strong technical competence, and dedication to their responsibilities. We wish them every success in their future endeavors.`).moveDown(2);
  } else if (docType === 'Employment Verification') {
    d.text(`TO WHOM IT MAY CONCERN`).moveDown()
     .text(`This letter serves as official verification that ${name} (Employee ID: ${data.employeeCode || 'N/A'}) is currently employed full-time with ${company} in the capacity of ${position} within the ${dept} department.`).moveDown()
     .text(`Date of Joining: ${joining}`)
     .text(`Current Salary: ${salary}`)
     .text(`Employment Status: ${data.status || 'Active'}`).moveDown()
     .text(`Please contact our Human Resources department if additional verification is required.`).moveDown(2);
  } else {
    d.text(`Subject: ${data.subject || docType}`).moveDown()
     .text(`Issued To: ${name} (${dept})`).moveDown()
     .text(data.customBody || `Official HR record generated for ${name} regarding ${position} at ${company}.`).moveDown(2);
  }

  d.font('Helvetica-Bold').text('Sincerely,').moveDown(0.5)
   .text('Human Resources Department')
   .font('Helvetica').text(company);
  d.end();
}

exports.offerPdf = (app, job, company, res) => {
  buildDocumentPdf('Offer Letter', {
    recipientName: app.name,
    designation: app.offer?.designation || job.title,
    department: app.offer?.department || job.department || 'Engineering',
    salary: app.offer?.salary,
    joiningDate: app.offer?.joiningDate || 'Upon confirmation',
    date: app.offer?.at || new Date()
  }, company, res);
};

exports.buildDocumentPdf = buildDocumentPdf;
